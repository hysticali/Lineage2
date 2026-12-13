import React from 'react';
import GedcomInspector from './GedcomInspector';
import { saveZip } from './zip';
import legacy from '../src/domain/gedcom-legacy';

export function downloadGedcom(source, filename) {
  const url = URL.createObjectURL(
    new Blob([source], { type: 'text/vnd.familysearch.gedcom;charset=utf-8' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ExchangeWarnings({ warnings }) {
  if (!warnings.length) return null;
  const items = warnings.map((message, i) => <li key={i}>{message}</li>);
  return (
    <section className="exchange-warnings" aria-label="Compatibility notes">
      <strong>Compatibility notes</strong>
      <ul>{items.slice(0, 4)}</ul>
      {items.length > 4 && (
        <details>
          <summary>Show {items.length - 4} more</summary>
          <ul>{items.slice(4)}</ul>
        </details>
      )}
    </section>
  );
}

export default function GedcomDownload({ result, onDownloaded }) {
  const [version, setVersion] = React.useState('7.0');
  const [error, setError] = React.useState('');
  const modern = version === '7.0';
  const preview = React.useMemo(() => {
    if (modern) return result;
    try {
      const converted = legacy.exportLegacy(result.source);
      return {
        source: converted.source,
        warnings: [...result.warnings, ...converted.warnings],
      };
    } catch (e) {
      return { error: e.message };
    }
  }, [modern, result]);
  return (
    <>
      <label className="exchange-format">
        Export format
        <select
          value={version}
          onChange={(event) => {
            setError('');
            setVersion(event.target.value);
          }}
        >
          <option value="7.0">GEDCOM 7.0 · Modern</option>
          <option value="5.5.1">GEDCOM 5.5.1 · Legacy</option>
        </select>
      </label>
      <p>
        {modern
          ? 'UTF-8 with support for GEDZIP media packages.'
          : 'UTF-8 for older family tree apps. Photos are included as file references.'}
      </p>
      {preview.error ? (
        <p role="alert">{preview.error}</p>
      ) : (
        <>
          <ExchangeWarnings warnings={preview.warnings} />
          <GedcomInspector key={version} source={preview.source} />
          {error && <p role="alert">{error}</p>}
          <div className="toolbar">
            <button
              type="button"
              className="btn btn-gradient"
              onClick={() => {
                downloadGedcom(
                  preview.source,
                  modern ? 'rootline-family.ged' : 'rootline-family-5.5.1.ged',
                );
                onDownloaded?.(version);
              }}
            >
              {onDownloaded ? 'Download GEDCOM (.ged)' : 'Download GEDCOM file'}
            </button>
            {modern && (
              <button type="button" onClick={() => saveZip(result, setError)}>
                Download GEDZIP (.gdz)
              </button>
            )}
          </div>
        </>
      )}
    </>
  );
}
