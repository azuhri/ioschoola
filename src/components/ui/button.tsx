import * as React from 'react';
import {Slot} from '@radix-ui/react-slot';
import {cva,type VariantProps} from 'class-variance-authority';
import {cn} from './utils';
export const buttonVariants=cva('btn',{variants:{variant:{default:'btn-primary',secondary:'btn-secondary',ghost:'btn-ghost',outline:'btn-outline',destructive:'btn-danger'},size:{default:'btn-md',sm:'btn-sm',icon:'btn-icon'}},defaultVariants:{variant:'default',size:'default'}});
export type ButtonProps=React.ComponentProps<'button'>&VariantProps<typeof buttonVariants>&{asChild?:boolean};
export function Button({className,variant,size,asChild=false,...props}:ButtonProps){const Comp=asChild?Slot:'button';return <Comp data-slot="button" className={cn(buttonVariants({variant,size}),className)} {...props}/>;}
export function IconButton({label,children,...props}:Omit<ButtonProps,'aria-label'>&{label:string}){return <Button variant="ghost" size="icon" title={label} aria-label={label} {...props}>{children}</Button>;}
