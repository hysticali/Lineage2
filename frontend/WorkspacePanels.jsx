import React from 'react';
import { Ic } from './icons';
import Modal from './Modal';
import PeopleSearch from './PeopleSearch';

export function useMobileLayout() {
  const [mobile, setMobile] = React.useState(() => matchMedia('(max-width: 800px)').matches);
  React.useEffect(() => {
    const query = matchMedia('(max-width: 800px)'), update = () => setMobile(query.matches);
    query.addEventListener('change', update); return () => query.removeEventListener('change', update);
  }, []);
  return mobile;
}

export function PeopleDrawer({ family, onSelect, onClose }) {
  const chosen = React.useRef(false);
  return <Modal title="Find a person" variant="drawer" onClose={onClose}
    returnFocus={() => chosen.current ? document.querySelector('[data-center-person-id]') : null}>
    <p className="drawer-intro">Search names, dates, or places. Choose someone to center their family wheel.</p>
    <PeopleSearch family={family} onSelect={id => { chosen.current = true; onSelect(id); onClose(); }} />
  </Modal>;
}

const toolIcons = {
  exchange: 'M3 7H20L15 2M21 17H4L9 22',
  browser: 'M3 3H21V21H3ZM3 9H21M7 6H8M11 6H12',
  sharing: 'M8 12a3 3 0 1 1-6 0a3 3 0 0 1 6 0M22 5a3 3 0 1 1-6 0a3 3 0 0 1 6 0M22 19a3 3 0 1 1-6 0a3 3 0 0 1 6 0M8 11L16 6M8 13L16 18',
  backups: 'M3 4V10H9M3 10A9 9 0 1 1 4 17M12 7V12L16 15',
  research: 'M17 10A7 7 0 1 1 3 10A7 7 0 0 1 17 10M15 15L21 21',
};

export function ToolsDrawer({ groups, initialGroup, onClose }) {
  const [active, setActive] = React.useState(initialGroup || null);
  return <Modal title="Tree tools" variant="drawer" onClose={onClose}>
    <p className="drawer-intro">Manage your archive here. The family wheel stays in place behind this panel.</p>
    <div className="tool-groups">{groups.map(group => {
      const isOpen = active === group.id;
      const descId = `tools-desc-${group.id}`;
      return <section className="tool-group" key={group.id}>
        <button className="tool-group-heading" aria-label={group.title} aria-describedby={descId} aria-expanded={isOpen} aria-controls={isOpen ? `tools-${group.id}` : undefined} onClick={() => setActive(isOpen ? null : group.id)}>
          <Ic size={21} d={toolIcons[group.id]} />
          <span><strong>{group.title}</strong><small id={descId}>{group.description}</small></span><span aria-hidden="true">{isOpen ? '−' : '+'}</span>
        </button>
        {isOpen && <div id={`tools-${group.id}`} className="tool-group-content">{group.content}</div>}
      </section>;
    })}</div>
  </Modal>;
}
