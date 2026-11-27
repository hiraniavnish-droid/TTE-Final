import React from 'react';
import { ArrowRight, ArrowUpRight, Building2, Home, Landmark, MapPin, Route } from 'lucide-react';
import '../styles/work-areas.css';

const builders = [
  { id: 'sou-hotels', title: 'Statue of Unity hotels', detail: 'Compare hotels and sightseeing in Kevadiya', icon: Landmark, tone: 'sage' },
  { id: 'sou-tent-city', title: 'SOU Tent City-1', detail: 'Cottage and villa quotations in Ekta Nagar', icon: Home, tone: 'peach' },
  { id: 'rajarshi', title: 'Rajarshi Travels', detail: 'Ready packages and custom hotel stays in Kutch', icon: Route, tone: 'berry' },
  { id: 'inland', title: 'Inland Tourways', detail: 'Hotel rates and multi-city Gujarat packages', icon: Building2, tone: 'sand' },
];

export function DestinationGallery({onSelect}: {onSelect: (id: string) => void}) {
  return <section className="itinerary-desk">
    <header><h1>Itinerary hub</h1><p>Choose a destination to prepare a quotation.</p></header>
    <div className="itinerary-options">
      <button className="itinerary-feature" onClick={() => onSelect('rann-utsav')}>
        <img src="/quotation-assets/dhordo-tent-city.jpg" alt="" width="960" height="640"/>
        <span className="itinerary-feature-copy">
          <small><MapPin size={14}/> Dhordo, Kutch</small>
          <strong>Rann Utsav</strong>
          <span>Tent City, Tent Resort and Namak Resort</span>
          <b>Build quotation <ArrowRight size={16}/></b>
        </span>
      </button>
      <div className="itinerary-list">{builders.map(({id, title, detail, icon: Icon, tone}) =>
        <button key={id} onClick={() => onSelect(id)} className={`itinerary-link tone-${tone}`}>
          <span className="itinerary-glyph"><Icon size={21} strokeWidth={1.65}/></span>
          <span><strong>{title}</strong><small>{detail}</small></span><ArrowUpRight className="itinerary-arrow" size={17}/>
        </button>
      )}</div>
    </div>
  </section>;
}
