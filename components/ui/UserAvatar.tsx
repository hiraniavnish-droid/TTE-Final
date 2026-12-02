import React from 'react';
import type { Lead } from '../../types';
import { Portrait, leadPortraitId } from './Portrait';
import { loginProfiles } from '../../lib/staffProfiles';
import { UserRound } from 'lucide-react';

interface UserAvatarProps {
  name: string;
  size?: number;
  className?: string;
  seed?: string;
  selectedPortrait?: number;
  imageSrc?: string;
}

export function UserAvatar({name, size = 32, className = '', seed = name, selectedPortrait, imageSrc}: UserAvatarProps) {
  const matches = name.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu) ?? [];
  const first = matches[0];
  const last = matches.length > 1 ? matches[matches.length - 1] : '';
  const initials = first ? (Array.from(first)[0] + (Array.from(last)[0] ?? '')).toLocaleUpperCase() : '';
  return (
    <span className={('crm-initials ' + className).trim()} aria-hidden="true"
      style={{position:'relative',overflow:'hidden',width:size,height:size,fontSize:Math.max(9,Math.round(size * .34))}}>
      <span className="crm-avatar-fallback">{initials || <UserRound size={Math.round(size * .55)} />}</span>
      {name && <Portrait seed={seed} selected={selectedPortrait} source={imageSrc}/>}
    </span>
  );
}

export function LeadAvatar({ lead, size, className }: { lead: Lead; size?: number; className?: string }) {
  return <UserAvatar name={lead.name} seed={lead.id} size={size} className={className}
    selectedPortrait={leadPortraitId(lead.id, lead.contact?.portraitId)}/>;
}


export function StaffAvatar({ name, size, className }: Pick<UserAvatarProps, 'name' | 'size' | 'className'>) {
  const profile = loginProfiles.find(({ name: account }) => account.toLowerCase() === name.trim().toLowerCase());
  return <UserAvatar name={name} size={size} className={className}
    selectedPortrait={profile?.placeholderPortrait} imageSrc={profile?.portraitSrc} />;
}
