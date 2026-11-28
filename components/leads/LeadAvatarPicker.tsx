import React, { useId, useState } from 'react';
import type { Lead } from '../../types';
import { LeadAvatar } from '../ui/UserAvatar';
import { leadPortraitId, portraitCollections, portraitSrc } from '../ui/Portrait';
import './lead-avatar-picker.css';

export function LeadAvatarPicker({ lead, onChange }: { lead: Lead; onChange: (id?: number) => void }) {
  const selected = leadPortraitId(lead.id, lead.contact.portraitId);
  const [open, setOpen] = useState(false);
  const [collection, setCollection] = useState(() => portraitCollections.findIndex(group =>
    selected >= group.first && selected <= group.last));
  const id = useId();
  const group = portraitCollections[collection] ?? portraitCollections[0];
  const portraits = Array.from({ length: group.last - group.first + 1 }, (_, index) => group.first + index);

  return <div className="lead-avatar-picker">
    <div className="lead-avatar-picker-header">
      <LeadAvatar lead={lead} size={46}/>
      <div>
        <strong>Lead avatar</strong>
        <small>{lead.contact.portraitId === selected ? 'Custom' : 'Automatic'}</small>
      </div>
      <button type="button" className="lead-avatar-toggle" aria-expanded={open} aria-controls={id}
        onClick={() => setOpen(value => !value)}>{open ? 'Close picker' : 'Change avatar'}</button>
    </div>
    <div id={id} hidden={!open}>
      {open && <>
        <div className="lead-avatar-collections" role="group" aria-label="Avatar styles">
          {portraitCollections.map((item, index) =>
            <button type="button" key={item.label} aria-pressed={group === item}
              onClick={() => setCollection(index)}>{item.label}</button>
          )}
        </div>
        <div className="lead-avatar-grid" role="group" aria-label={group.label + ' avatars'}>
          {portraits.map(portrait => <button type="button" key={portrait}
            aria-label={`Avatar ${portrait}`} aria-pressed={portrait === selected}
            onClick={() => onChange(portrait)}>
            <img src={portraitSrc(portrait)} alt="" width={96} height={96} decoding="async" loading="lazy" draggable={false}/>
          </button>)}
        </div>
        <button type="button" className="lead-avatar-reset" aria-pressed={lead.contact.portraitId !== selected}
          onClick={() => onChange()}>Use automatic avatar</button>
      </>}
    </div>
  </div>;
}
