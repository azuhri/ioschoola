import type { RoomEnvironment } from '../studio/catalog';
export type Position = { x: number; y: number };
export type Participant = Position & {
  id: string;
  name: string;
  role: 'guru' | 'murid';
  avatar: string;
  hand: boolean;
  mic: boolean;
  camera?: boolean;
};
export type Message = {
  id: number;
  from: string;
  name: string;
  scope: 'kelas' | 'dekat';
  text: string;
};
export type Signal = { id: number; from: string; data: unknown };
export type Session = Position & {
  environment?: RoomEnvironment | null;
  partnerName?: string | null;
  code: string;
  token: string;
  id: string;
  role: Participant['role'];
  name: string;
  avatar: string;
};
export type Snapshot = {
  environment?: RoomEnvironment | null;
  partnerName?: string | null;
  selfId: string;
  participants: Participant[];
  messages: Message[];
  focus: boolean;
  signals: Signal[];
};
