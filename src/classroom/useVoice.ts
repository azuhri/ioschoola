import { useCallback, useEffect, useRef, useState } from 'react';

type Signal = { id: number; from: string; data: unknown };
type Kind = 'audio' | 'video';
type TrackSet = Record<Kind, MediaStreamTrack | null>;
type VoiceOptions = {
  selfId: string;
  peers: string[];
  remoteMicIds: string[];
  remoteCameraIds?: string[];
  signals: Signal[];
  sendSignal: (to: string, data: unknown) => Promise<void>;
  loadIceServers?: () => Promise<RTCIceServer[]>;
};
type Packet =
  | { kind: 'hello' }
  | { kind: 'offer' | 'answer'; call: string; sdp: string }
  | { kind: 'ice'; call: string; candidate: RTCIceCandidateInit };
type Link = {
  pc: RTCPeerConnection;
  call: string;
  audio: HTMLAudioElement;
  senders: Partial<Record<Kind, RTCRtpSender>>;
  ready: boolean;
  started: number;
  disconnected: number;
};
const mediaKinds: Kind[] = ['audio', 'video'];
const emptyTracks = (): TrackSet => ({ audio: null, video: null });
const defaultServers: RTCIceServer[] = [
  { urls: 'stun:stun.cloudflare.com:3478' },
];
const emptyIds: string[] = [];

// Use one negotiation owner per pair. Pre-negotiating audio and video lets each
// person enable/disable either device independently without additional SDP races.
class MediaRoom {
  private links = new Map<string, Link>();
  private waitingIce = new Map<string, RTCIceCandidateInit[]>();
  private lastHello = new Map<string, number>();
  private jobs = new Map<string, Promise<void>>();
  private peers = new Set<string>();
  private broadcasting = new Set<string>();
  private seen = new Set<number>();
  private tracks = emptyTracks();
  private closed = false;
  private retryTimer: number;
  private ice?: { servers: Promise<RTCIceServer[]>; expires: number };

  constructor(
    private self: string,
    private send: (peer: string, packet: Packet) => Promise<void>,
    private report: (message: string) => void,
    private showVideo: (id: string, stream: MediaStream | null) => void,
    private loadIce?: () => Promise<RTCIceServer[]>,
  ) {
    this.retryTimer = window.setInterval(() => this.reconcile(), 2500);
    document.addEventListener('pointerdown', this.unlock);
    document.addEventListener('keydown', this.unlock);
  }
  private unlock = () => {
    for (const { audio } of this.links.values())
      if (audio.paused && audio.srcObject) void audio.play().catch(() => {});
  };
  update(
    peers: string[],
    remoteMics: string[],
    remoteCameras: string[],
    signals: Signal[],
    tracks: TrackSet,
  ) {
    this.peers = new Set(peers);
    this.broadcasting = new Set([...remoteMics, ...remoteCameras]);
    for (const kind of mediaKinds) {
      if (tracks[kind] === this.tracks[kind]) continue;
      for (const link of this.links.values())
        void link.senders[kind]?.replaceTrack(tracks[kind]).catch(() => {});
    }
    this.tracks = tracks;
    this.reconcile();
    for (const signal of signals) {
      if (this.seen.has(signal.id)) continue;
      this.seen.add(signal.id);
      if (this.seen.size > 1024)
        this.seen.delete(this.seen.values().next().value!);
      if (!this.peers.has(signal.from)) continue;
      const data = signal.data;
      if (!data || typeof data !== 'object' || !('kind' in data)) continue;
      this.enqueue(signal.from, () =>
        this.receive(signal.from, data as Packet),
      );
    }
  }
  private enqueue(peer: string, task: () => Promise<void>) {
    const previous = this.jobs.get(peer) ?? Promise.resolve();
    const next = previous
      .then(async () => {
        if (!this.closed && this.peers.has(peer)) await task();
      })
      .catch(() => {
        /* Heartbeat retries failed negotiations. */
      });
    this.jobs.set(peer, next);
    void next.then(() => {
      if (this.jobs.get(peer) === next) this.jobs.delete(peer);
    });
  }
  private wanted(peer: string) {
    return (
      this.peers.has(peer) &&
      (!!this.tracks.audio ||
        !!this.tracks.video ||
        this.broadcasting.has(peer))
    );
  }
  private reconcile() {
    if (this.closed || !window.RTCPeerConnection) return;
    const now = Date.now();
    for (const [id, link] of this.links) {
      if (
        !this.wanted(id) ||
        link.pc.connectionState === 'failed' ||
        (link.disconnected && now - link.disconnected > 5500) ||
        (!link.ready && now - link.started > 24000)
      )
        this.drop(id);
    }
    for (const id of this.peers) {
      if (!this.wanted(id) || this.links.has(id) || this.jobs.has(id)) continue;
      if ((this.lastHello.get(id) ?? 0) > now - 3000) continue;
      this.lastHello.set(id, now);
      if (this.self < id) this.enqueue(id, () => this.offer(id));
      else void this.send(id, { kind: 'hello' }).catch(() => {});
    }
  }
  private drop(id: string) {
    const link = this.links.get(id);
    if (!link) return;
    this.links.delete(id);
    link.pc.ontrack = null;
    link.pc.onicecandidate = null;
    link.pc.onconnectionstatechange = null;
    link.audio.pause();
    link.audio.srcObject = null;
    link.audio.remove();
    link.pc.close();
    if (!this.closed) this.showVideo(id, null);
    this.waitingIce.delete(id + ':' + link.call);
  }
  private servers() {
    if (!this.loadIce) return Promise.resolve(defaultServers);
    if (this.ice && this.ice.expires > Date.now()) return this.ice.servers;
    // Short cached leases keep new calls usable during a longer lesson.
    const servers = this.loadIce()
      .then((list) => (list?.length ? list : defaultServers))
      .catch(() => defaultServers);
    this.ice = { servers, expires: Date.now() + 5 * 60000 };
    return servers;
  }
  private async open(id: string, call: string) {
    const iceServers = await this.servers();
    if (this.closed || !this.wanted(id)) return undefined;
    this.drop(id);
    const pc = new RTCPeerConnection({ iceServers });
    const audio = document.createElement('audio');
    audio.autoplay = true;
    audio.setAttribute('playsinline', '');
    audio.hidden = true;
    document.body.append(audio);
    const link: Link = {
      pc,
      call,
      audio,
      senders: {},
      ready: false,
      started: Date.now(),
      disconnected: 0,
    };
    this.links.set(id, link);
    pc.onicecandidate = ({ candidate }) => {
      if (candidate && this.links.get(id) === link)
        void this.send(id, {
          kind: 'ice',
          call,
          candidate: candidate.toJSON(),
        }).catch(() => {});
    };
    pc.ontrack = ({ track }) => {
      if (this.links.get(id) !== link) return;
      const stream = new MediaStream([track]);
      if (track.kind === 'audio') {
        // Exactly one audio sink. Video elements only receive video tracks and stay muted.
        audio.srcObject = stream;
        const play = () => {
          if (this.links.get(id) === link) void audio.play().catch(() => {});
        };
        track.onunmute = play;
        play();
      } else if (track.kind === 'video') {
        const show = () => {
          if (this.links.get(id) === link) this.showVideo(id, stream);
        };
        const hide = () => {
          if (this.links.get(id) === link) this.showVideo(id, null);
        };
        track.onunmute = show;
        track.onmute = hide;
        track.onended = hide;
        if (!track.muted) show();
      }
    };
    pc.onconnectionstatechange = () => {
      if (this.links.get(id) !== link) return;
      if (pc.connectionState === 'connected') {
        link.ready = true;
        link.disconnected = 0;
      }
      if (pc.connectionState === 'disconnected') link.disconnected = Date.now();
      if (pc.connectionState === 'failed')
        this.report(
          'Sambungan kamera dan suara belum berhasil. Mencoba kembali. Obrolan teks tetap tersedia.',
        );
    };
    return link;
  }
  private async attach(link: Link, kind: Kind, tx: RTCRtpTransceiver) {
    tx.direction = 'sendrecv';
    link.senders[kind] = tx.sender;
    await tx.sender.replaceTrack(this.tracks[kind]);
  }
  private async offer(id: string) {
    if (this.links.has(id) || !this.wanted(id)) return;
    const call = crypto.randomUUID();
    const link = await this.open(id, call);
    if (!link) return;
    for (const kind of mediaKinds)
      await this.attach(
        link,
        kind,
        link.pc.addTransceiver(kind, { direction: 'sendrecv' }),
      );
    await link.pc.setLocalDescription(await link.pc.createOffer());
    if (this.links.get(id) === link)
      await this.send(id, {
        kind: 'offer',
        call,
        sdp: link.pc.localDescription!.sdp,
      });
  }
  private async receive(id: string, packet: Packet) {
    if (packet.kind === 'hello') {
      if (this.self < id && this.wanted(id)) {
        const existing = this.links.get(id);
        if (existing && Date.now() - existing.started > 7000) this.drop(id);
        await this.offer(id);
      }
      return;
    }
    if (typeof packet.call !== 'string' || packet.call.length > 80) return;
    const key = id + ':' + packet.call;
    let link = this.links.get(id);
    if (packet.kind === 'ice') {
      if (!link || link.call !== packet.call || !link.pc.remoteDescription) {
        const queue = this.waitingIce.get(key) ?? [];
        if (
          queue.length < 48 &&
          (this.waitingIce.has(key) || this.waitingIce.size < 128)
        ) {
          queue.push(packet.candidate);
          this.waitingIce.set(key, queue);
        }
      } else await link.pc.addIceCandidate(packet.candidate);
      return;
    }
    if (typeof packet.sdp !== 'string') return;
    if (packet.kind === 'offer' && this.self > id) {
      if (!this.wanted(id)) return;
      link = await this.open(id, packet.call);
    } else if (packet.kind !== 'answer' || link?.call !== packet.call) return;
    if (!link) return;
    await link.pc.setRemoteDescription({ type: packet.kind, sdp: packet.sdp });
    for (const candidate of this.waitingIce.get(key) ?? [])
      await link.pc.addIceCandidate(candidate).catch(() => {});
    this.waitingIce.delete(key);
    if (packet.kind === 'offer') {
      // Respond on the transceiver associated with each offered m-line.
      for (const tx of link.pc.getTransceivers()) {
        const kind = tx.receiver.track.kind;
        if (kind === 'audio' || kind === 'video')
          await this.attach(link, kind, tx);
      }
      await link.pc.setLocalDescription(await link.pc.createAnswer());
      if (this.links.get(id) === link)
        await this.send(id, {
          kind: 'answer',
          call: packet.call,
          sdp: link.pc.localDescription!.sdp,
        });
    }
  }
  close() {
    this.closed = true;
    window.clearInterval(this.retryTimer);
    document.removeEventListener('pointerdown', this.unlock);
    document.removeEventListener('keydown', this.unlock);
    for (const id of [...this.links.keys()]) this.drop(id);
    this.waitingIce.clear();
  }
}

export function useVoice(options: VoiceOptions) {
  const [tracks, setTracks] = useState<TrackSet>(emptyTracks);
  const [pending, setPending] = useState({ audio: false, video: false });
  const [error, setError] = useState<string | null>(null);
  const [localVideo, setLocalVideo] = useState<MediaStream | null>(null);
  const [remoteVideos, setRemoteVideos] = useState<Record<string, MediaStream>>(
    {},
  );
  const held = useRef<TrackSet>(emptyTracks());
  const attempts = useRef({ audio: 0, video: 0 });
  const acquiring = useRef({ audio: false, video: false });
  const engine = useRef<MediaRoom | null>(null);
  const latest = useRef(options);
  latest.current = options;
  const remoteCameras = options.remoteCameraIds ?? emptyIds;
  useEffect(() => {
    if (!options.selfId) return;
    const room = new MediaRoom(
      options.selfId,
      (peer, packet) => latest.current.sendSignal(peer, packet),
      setError,
      (id, stream) =>
        setRemoteVideos((values) => {
          if (stream === values[id] || (!stream && !values[id])) return values;
          const next = { ...values };
          if (stream) next[id] = stream;
          else delete next[id];
          return next;
        }),
      () =>
        latest.current.loadIceServers?.() ?? Promise.resolve(defaultServers),
    );
    engine.current = room;
    return () => {
      room.close();
      engine.current = null;
      for (const kind of mediaKinds) {
        ++attempts.current[kind];
        acquiring.current[kind] = false;
        held.current[kind]?.stop();
      }
      held.current = emptyTracks();
    };
  }, [options.selfId]);
  useEffect(() => {
    engine.current?.update(
      options.peers,
      options.remoteMicIds,
      remoteCameras,
      options.signals,
      tracks,
    );
  }, [
    options.selfId,
    options.peers,
    options.remoteMicIds,
    remoteCameras,
    options.signals,
    tracks,
  ]);
  const release = useCallback((kind: Kind) => {
    const track = held.current[kind];
    if (track) {
      track.onended = null;
      track.stop();
    }
    held.current = { ...held.current, [kind]: null };
    setTracks(held.current);
    if (kind === 'video') setLocalVideo(null);
  }, []);
  const change = useCallback(
    async (kind: Kind) => {
      if (acquiring.current[kind]) return;
      setError(null);
      if (held.current[kind]) {
        release(kind);
        return;
      }
      const device = kind === 'audio' ? 'Mikrofon' : 'Kamera';
      if (
        !window.isSecureContext ||
        !navigator.mediaDevices?.getUserMedia ||
        !window.RTCPeerConnection
      ) {
        setError(
          device +
            ' memerlukan browser yang mendukung panggilan serta koneksi HTTPS atau localhost.',
        );
        return;
      }
      const request = ++attempts.current[kind];
      acquiring.current[kind] = true;
      setPending((p) => ({ ...p, [kind]: true }));
      try {
        const result = await navigator.mediaDevices.getUserMedia(
          kind === 'audio'
            ? {
                audio: { echoCancellation: true, noiseSuppression: true },
                video: false,
              }
            : {
                video: {
                  width: { ideal: 640 },
                  height: { ideal: 360 },
                  frameRate: { ideal: 18, max: 24 },
                  facingMode: 'user',
                },
                audio: false,
              },
        );
        if (attempts.current[kind] !== request || !engine.current) {
          result.getTracks().forEach((t) => t.stop());
          return;
        }
        const track =
          kind === 'audio'
            ? result.getAudioTracks()[0]
            : result.getVideoTracks()[0];
        if (!track) throw new Error();
        held.current = { ...held.current, [kind]: track };
        setTracks(held.current);
        if (kind === 'video') setLocalVideo(result);
        track.onended = () => {
          if (held.current[kind] === track) release(kind);
        };
      } catch (cause) {
        if (attempts.current[kind] !== request) return;
        const reason = cause instanceof DOMException ? cause.name : '';
        setError(
          reason === 'NotFoundError'
            ? device + ' tidak ditemukan pada perangkat ini.'
            : reason === 'NotAllowedError'
              ? 'Izin ' +
                device.toLowerCase() +
                ' belum diberikan. Periksa izin situs di browser.'
              : device +
                ' belum dapat diakses. Periksa perangkat dan coba kembali.',
        );
      } finally {
        if (attempts.current[kind] === request) {
          acquiring.current[kind] = false;
          setPending((p) => ({ ...p, [kind]: false }));
        }
      }
    },
    [release],
  );
  return {
    enabled: !!tracks.audio,
    cameraEnabled: !!tracks.video,
    toggle: () => change('audio'),
    toggleCamera: () => change('video'),
    pendingCamera: pending.video,
    pendingMic: pending.audio,
    error,
    localVideo,
    remoteVideos,
  };
}
