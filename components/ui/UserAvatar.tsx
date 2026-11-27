import React from 'react';
import { UserRound } from 'lucide-react';

interface UserAvatarProps {
  name: string;
  size?: number;
  className?: string;
}

export function UserAvatar({name, size = 32, className = ''}: UserAvatarProps) {
  const matches = name.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu) ?? [];
  const first = matches[0];
  const last = matches.length > 1 ? matches[matches.length - 1] : '';
  const initials = first ? (Array.from(first)[0] + (Array.from(last)[0] ?? '')).toLocaleUpperCase() : '';
  return (
    <span className={('crm-initials ' + className).trim()} aria-hidden="true"
      style={{width:size,height:size,fontSize:Math.max(9,Math.round(size * .34))}}>
      {initials || <UserRound size={Math.round(size * .55)} />}
    </span>
  );
}
