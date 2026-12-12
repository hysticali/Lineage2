import React from 'react';
import { Ic } from './icons';
import { Btn } from './PersonCard';
import { Sprig } from './Woodland';

export default function InfoPanel({
  canEdit,
  showOnboarding,
  isEmptyTree,
  chartView,
  onStartNewTree,
  onImportGedcom,
}) {
  const garden = chartView === 'garden';
  return (
    <div className="glass info-panel">
      <Sprig />
      {showOnboarding && canEdit && (
        <div className="info-panel-onboarding">
          <h3 className="fd">Build your own tree</h3>
          <p>
            Begin with one person or bring your family history from a GEDCOM
            file.
          </p>
          <div className="info-panel-cta">
            <Btn full gradient onClick={onStartNewTree}>
              <Ic d="M12 5v14M5 12h14" />
              Start your own tree
            </Btn>
            <Btn full variant="outline" onClick={onImportGedcom}>
              <Ic d="M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6" />
              Import GEDCOM
            </Btn>
          </div>
        </div>
      )}
      <h3 className="guide-title">{garden ? 'Flower chart' : 'Atlas'} guide</h3>
      <ul className="info-panel-list">
        <li>
          <Ic d="M5 3l15 9-7 1 4 7-3 1-4-7-4 4Z" />
          {isEmptyTree && canEdit
            ? 'Choose an empty parent slot to grow your tree.'
            : 'Select a name to open their journal.'}
        </li>
        <li>
          <Ic d="M12 3a9 9 0 1 0 .01 0M12 8a4 4 0 1 0 .01 0M12 1v4m0 14v4M1 12h4m14 0h4" />
          Double-click a person or press R to center them.
        </li>
        <li>
          <Ic d="M3 18Q7 6 21 4Q20 19 8 18M3 21l12-11" />
          Follow a branch to reveal more generations.
        </li>
      </ul>
    </div>
  );
}
