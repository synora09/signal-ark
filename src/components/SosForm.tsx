import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { NEED_TYPE_LABELS, type NeedType } from '../types/sos';
import { MapPinIcon, UsersIcon } from './Icons';

export interface SosFormValues {
  need_type: NeedType;
  people_count: number;
  note: string;
  lat: number | null;
  lng: number | null;
}

interface SosFormProps {
  effectiveOnline: boolean;
  isSubmitting: boolean;
  onSubmit: (values: SosFormValues) => Promise<void>;
  onCancel?: () => void;
}

const NEED_OPTIONS: { value: NeedType; label: string; hint: string }[] = [
  { value: 'medical', label: NEED_TYPE_LABELS.medical, hint: 'Injury, medicine, oxygen' },
  { value: 'rescue', label: NEED_TYPE_LABELS.rescue, hint: 'Trapped, rising water' },
  { value: 'shelter', label: NEED_TYPE_LABELS.shelter, hint: 'Safe roof or dry space' },
  { value: 'food_water', label: NEED_TYPE_LABELS.food_water, hint: 'Drinking water, rations' },
];

type GeoState = 'idle' | 'detecting' | 'ready' | 'unavailable';

function parseCoordinate(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

/**
 * Mobile-first SOS submission form with automatic GPS detection and manual fallback.
 */
export function SosForm({
  effectiveOnline,
  isSubmitting,
  onSubmit,
  onCancel,
}: SosFormProps) {
  const [needType, setNeedType] = useState<NeedType>('medical');
  const [peopleCount, setPeopleCount] = useState<number>(1);
  const [note, setNote] = useState<string>('');
  const [manualArea, setManualArea] = useState<string>('');
  const [latInput, setLatInput] = useState<string>('');
  const [lngInput, setLngInput] = useState<string>('');
  const [geoState, setGeoState] = useState<GeoState>('idle');
  const [geoMessage, setGeoMessage] = useState<string>(
    'Trying to detect your location…',
  );
  const [formError, setFormError] = useState<string | null>(null);

  const detectLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setGeoState('unavailable');
      setGeoMessage('GPS is unavailable here. Enter coordinates or an area below.');
      return;
    }

    setGeoState('detecting');
    setGeoMessage('Detecting GPS coordinates…');

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatInput(pos.coords.latitude.toFixed(5));
        setLngInput(pos.coords.longitude.toFixed(5));
        setGeoState('ready');
        setGeoMessage('GPS location detected.');
      },
      () => {
        setGeoState('unavailable');
        setGeoMessage(
          'Could not get GPS automatically. You can still submit using the manual location fallback below.',
        );
      },
      { enableHighAccuracy: true, timeout: 7000, maximumAge: 60000 },
    );
  }, []);

  useEffect(() => {
    detectLocation();
  }, [detectLocation]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const lat = parseCoordinate(latInput);
    const lng = parseCoordinate(lngInput);

    if (latInput.trim() && lat === null) {
      setFormError('Latitude must be a valid number (or leave it blank).');
      return;
    }
    if (lngInput.trim() && lng === null) {
      setFormError('Longitude must be a valid number (or leave it blank).');
      return;
    }
    if (lat !== null && (lat < -90 || lat > 90)) {
      setFormError('Latitude must be between -90 and 90.');
      return;
    }
    if (lng !== null && (lng < -180 || lng > 180)) {
      setFormError('Longitude must be between -180 and 180.');
      return;
    }

    const safePeople = Math.max(1, Math.min(999, Math.round(peopleCount || 1)));
    const trimmedNote = note.trim();
    const trimmedArea = manualArea.trim();
    const combinedNote = trimmedArea
      ? trimmedNote
        ? `Landmark: ${trimmedArea} | ${trimmedNote}`
        : `Landmark: ${trimmedArea}`
      : trimmedNote || `${NEED_TYPE_LABELS[needType]} assistance requested`;

    await onSubmit({
      need_type: needType,
      people_count: safePeople,
      note: combinedNote,
      lat,
      lng,
    });

    // Reset note & area after queuing so user can submit another report cleanly
    setNote('');
    setManualArea('');
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-rose-500/35 bg-slate-900/85 p-5 shadow-xl sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center rounded-full bg-rose-500/15 px-2.5 py-1 text-xs font-semibold text-rose-300 ring-1 ring-rose-500/30">
            Emergency SOS Report
          </span>
          <h3 className="mt-2 text-xl font-bold text-slate-50">
            Request Urgent Help
          </h3>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            {effectiveOnline
              ? 'Saves to your device first, then syncs immediately.'
              : 'Offline mode active: saves safely to this device and sends automatically when signal returns.'}
          </p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="cursor-pointer rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:bg-slate-800"
          >
            Close
          </button>
        )}
      </div>

      {/* Need type selector */}
      <fieldset className="mt-5">
        <legend className="text-sm font-semibold text-slate-200">
          What kind of help do you need?
        </legend>
        <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {NEED_OPTIONS.map((option) => {
            const selected = needType === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setNeedType(option.value)}
                aria-pressed={selected}
                className={`min-h-[68px] cursor-pointer rounded-xl border p-3 text-left transition ${
                  selected
                    ? 'border-rose-400 bg-rose-500/20 text-rose-50 ring-1 ring-rose-400/60'
                    : 'border-slate-700 bg-slate-950/60 text-slate-300 hover:border-slate-500'
                }`}
              >
                <div className="text-sm font-bold">{option.label}</div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  {option.hint}
                </div>
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* Number of people */}
      <div className="mt-5">
        <label
          htmlFor="sos-people-count"
          className="flex items-center gap-1.5 text-sm font-semibold text-slate-200"
        >
          <UsersIcon className="h-4 w-4 text-slate-400" />
          Number of people needing help
        </label>
        <div className="mt-2 flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setPeopleCount((c) => Math.max(1, c - 1))}
            aria-label="Decrease people count"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-slate-700 bg-slate-950 text-lg font-bold text-slate-200 hover:bg-slate-800"
          >
            -
          </button>
          <input
            id="sos-people-count"
            type="number"
            min={1}
            max={999}
            value={peopleCount}
            onChange={(e) => setPeopleCount(Math.max(1, Number(e.target.value) || 1))}
            className="h-11 w-24 rounded-xl border border-slate-700 bg-slate-950 px-3 text-center text-base font-bold text-slate-100 focus:border-rose-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setPeopleCount((c) => Math.min(999, c + 1))}
            aria-label="Increase people count"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-slate-700 bg-slate-950 text-lg font-bold text-slate-200 hover:bg-slate-800"
          >
            +
          </button>
        </div>
      </div>

      {/* Short note */}
      <div className="mt-5">
        <label
          htmlFor="sos-note"
          className="block text-sm font-semibold text-slate-200"
        >
          Short note (situation, medical details, floor/access)
        </label>
        <textarea
          id="sos-note"
          rows={3}
          maxLength={400}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Example: Water on ground floor, 2 elderly people need insulin and drinking water."
          className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-rose-400 focus:outline-none"
        />
      </div>

      {/* Location detection + manual fallback */}
      <div className="mt-5 rounded-xl border border-slate-800 bg-slate-950/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
            <MapPinIcon className="h-4 w-4 text-amber-400" />
            <span>Location</span>
          </div>
          <button
            type="button"
            onClick={detectLocation}
            disabled={geoState === 'detecting'}
            className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
          >
            {geoState === 'detecting' ? 'Detecting…' : 'Detect GPS'}
          </button>
        </div>

        <p
          className={`mt-1.5 text-xs ${
            geoState === 'ready'
              ? 'text-emerald-300'
              : geoState === 'unavailable'
                ? 'text-amber-300'
                : 'text-slate-400'
          }`}
        >
          {geoMessage}
        </p>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="sos-lat" className="block text-xs text-slate-400">
              Latitude (optional)
            </label>
            <input
              id="sos-lat"
              type="text"
              inputMode="decimal"
              value={latInput}
              onChange={(e) => setLatInput(e.target.value)}
              placeholder="e.g. 28.6139"
              className="mt-1 h-10 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="sos-lng" className="block text-xs text-slate-400">
              Longitude (optional)
            </label>
            <input
              id="sos-lng"
              type="text"
              inputMode="decimal"
              value={lngInput}
              onChange={(e) => setLngInput(e.target.value)}
              placeholder="e.g. 77.2090"
              className="mt-1 h-10 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-3">
          <label htmlFor="sos-manual-area" className="block text-xs text-slate-400">
            Manual landmark / street fallback (helpful if GPS failed)
          </label>
          <input
            id="sos-manual-area"
            type="text"
            maxLength={120}
            value={manualArea}
            onChange={(e) => setManualArea(e.target.value)}
            placeholder="e.g. Near North Bridge Bus Stop, Sector 4"
            className="mt-1 h-10 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
          />
        </div>
      </div>

      {formError && (
        <p role="alert" className="mt-4 text-sm font-medium text-rose-300">
          {formError}
        </p>
      )}

      <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <button
          type="submit"
          disabled={isSubmitting}
          className="min-h-[48px] flex-1 cursor-pointer rounded-xl bg-rose-600 px-5 py-3 text-base font-bold text-white shadow-lg shadow-rose-950/50 transition hover:bg-rose-500 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting
            ? 'Saving SOS…'
            : effectiveOnline
              ? 'Send SOS Now'
              : 'Save SOS Offline (Queue)'}
        </button>
      </div>
    </form>
  );
}
