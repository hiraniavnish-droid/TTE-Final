
import React from 'react';
import { Check, Palmtree, Plane, BedDouble, FileCheck, Car, Shield } from 'lucide-react';
import { cn } from '../utils/helpers';

const serviceArt: Record<string,string> = {
  'Holiday Package':'/atlas-art/luggage-128.webp', 'Flight Booking':'/travel-objects/plane-96.webp',
  'Hotel Booking':'/atlas-art/resort-128.webp', 'Visa Service':'/travel-objects/passport-96.webp',
  'Cab/Transfer':'/atlas-art/route-128.webp',
};

export const SERVICE_OPTIONS = [
  { id: 'Holiday Package', icon: Palmtree },
  { id: 'Flight Booking', icon: Plane },
  { id: 'Hotel Booking', icon: BedDouble },
  { id: 'Visa Service', icon: FileCheck },
  { id: 'Cab/Transfer', icon: Car },
  { id: 'Travel Insurance', icon: Shield },
];

interface ServiceSelectorProps {
  selectedServices: string[];
  onChange?: (services: string[]) => void;
  readOnly?: boolean;
}

export const ServiceSelector: React.FC<ServiceSelectorProps> = ({ 
  selectedServices, 
  onChange,
  readOnly = false 
}) => {

  const handleToggle = (id: string) => {
    if (readOnly || !onChange) return;

    // Logic: 'Holiday Package' is exclusive
    if (id === 'Holiday Package') {
        // If selecting Holiday Package, clear everything else and select only it
        // If deselecting it, just clear it
        if (selectedServices.includes(id)) {
            onChange([]);
        } else {
            onChange([id]);
        }
    } else {
        // If selecting any other service
        let newServices = [...selectedServices];
        
        // 1. Remove 'Holiday Package' if it exists (since we are picking individual services)
        if (newServices.includes('Holiday Package')) {
            newServices = newServices.filter(s => s !== 'Holiday Package');
        }

        // 2. Toggle the specific ID
        if (newServices.includes(id)) {
            newServices = newServices.filter(s => s !== id);
        } else {
            newServices.push(id);
        }
        
        onChange(newServices);
    }
  };

  // Check if Holiday Package is active to visually disable others
  const isHolidayPackageActive = selectedServices.includes('Holiday Package');

  // Read Only Mode (Badge Style)
  if (readOnly) {
      if (selectedServices.length === 0) {
          return <p className="text-xs text-[color:var(--crm-muted)] italic">No services selected.</p>;
      }
      return (
          <div className="flex flex-wrap gap-2">
              {selectedServices.map(service => {
                  const opt = SERVICE_OPTIONS.find(o => o.id === service);
                  if (!opt) return null;
                  const Icon = opt.icon;
                  return (
                      <div key={service} className={cn(
                          "flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium",
                          "bg-[var(--crm-accent-soft)] border-[var(--crm-border)] text-[color:var(--crm-accent)]"
                      )}>
                          <Icon size={14} />
                          {service}
                      </div>
                  );
              })}
          </div>
      );
  }

  // Edit/Select Mode (Grid Style)
  return (
    <div className="hz-services grid grid-cols-3 gap-2">
      {SERVICE_OPTIONS.map((option) => {
        const isSelected = selectedServices.includes(option.id);
        const Icon = option.icon;
        
        // Determine disabled state
        const isDisabled = isHolidayPackageActive && option.id !== 'Holiday Package';

        return (
          <button
            key={option.id}
            type="button"
            onClick={() => handleToggle(option.id)}
            aria-pressed={isSelected}
            disabled={isDisabled}
            className={cn(
              "flex flex-col items-center justify-center p-3 min-h-[56px] rounded-xl border transition-all duration-200 gap-2", 
              isDisabled && "opacity-30 cursor-not-allowed grayscale",
              isSelected
                ? "bg-[var(--crm-accent-soft)] border-[var(--crm-accent)] text-[color:var(--crm-accent)]"
                : "bg-[var(--crm-muted-surface)] border-[var(--crm-border)] text-[color:var(--crm-muted)]"
            )}
          >
            {serviceArt[option.id] ? <img src={serviceArt[option.id]} alt=""/> : <Icon size={25}/>}
            {isSelected && <b><Check size={12}/></b>}
            <span className="text-[10px] font-bold text-center leading-tight">{option.id}</span>
          </button>
        );
      })}
    </div>
  );
};
