import React from 'react';
import { ArrowRight, ArrowUpRight, MapPin } from 'lucide-react';
import { AtlasArt, PageArt } from './ui/AtlasArt';
import '../styles/work-areas.css';

const builders = [
  { id: 'sou-hotels', title: 'Statue of Unity hotels', detail: 'Compare hotels and sightseeing in Kevadiya', art: 'resort' },
  { id: 'sou-tent-city', title: 'SOU Tent City-1', detail: 'Cottage and villa quotations in Ekta Nagar', art: 'statue' },
  { id: 'rajarshi', title: 'Rajarshi Travels', detail: 'Ready packages and custom hotel stays in Kutch', art: 'luggage' },
  { id: 'inland', title: 'Inland Tourways', detail: 'Hotel rates and multi-city Gujarat packages', art: 'route' },
] as const;

export function DestinationGallery({onSelect}: {onSelect: (id: string) => void}) {
  return <section className="itinerary-desk">
    <header className="atlas-heading itinerary-header atlas-title-line"><PageArt object="map"/><div><h1>Itinerary hub</h1><p>Choose a destination to prepare a quotation.</p></div></header>
    <div className="itinerary-options">
      <button className="itinerary-feature" onClick={() => onSelect('rann-utsav')}>
        <span className="itinerary-postcard">
          <img className="itinerary-landscape" src="/quotation-assets/dhordo-tent-city.jpg" alt="" width="960" height="640"/>
          <span className="itinerary-location"><MapPin size={14} aria-hidden="true"/>Dhordo, Kutch</span>
        </span>
        <span className="itinerary-feature-copy">
          <AtlasArt object="terrain" size={160} className="itinerary-map-object"/>
          <strong>Rann Utsav</strong>
          <span>Tent City, Tent Resort and Namak Resort</span>
          <b>Build quotation <ArrowRight size={16} aria-hidden="true"/></b>
        </span>
      </button>
      <div className="itinerary-list">{builders.map(({id, title, detail, art}) =>
        <button key={id} onClick={() => onSelect(id)} className="itinerary-link">
          <PageArt object={art} size={44}/>
          <span className="itinerary-name"><strong>{title}</strong><small>{detail}</small></span>
          <span className="itinerary-arrow" aria-hidden="true"><ArrowUpRight size={17}/></span>
        </button>
      )}</div>
    </div>
  </section>;
}
