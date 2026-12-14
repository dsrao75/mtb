import { useForm } from './FormContext';
import { NumberField, Segmented, TextField } from './Fields';
import { newRect, newRoom, type AreaState, type RoomState } from '@/schemas/shared';
import { AREA_LABEL, LENGTH_LABEL, AREA_OF } from '@/utils/units';

/** Net area as one figure or as rectangular rooms with exclusions (FR-03). */
export interface AreaWords {
  /** "Room" or "Wall". */
  item: string;
  /** Second dimension: "Width" for floors, "Height" for walls. */
  second: string;
  /** "Exclusion" or "Opening". */
  exclusion: string;
  exclusionPlaceholder: string;
  measure: string;
  note: string;
}

const ROOM_WORDS: AreaWords = {
  item: 'Room', second: 'Width', exclusion: 'Exclusion', exclusionPlaceholder: 'e.g. Kitchen island', measure: 'Measure rooms',
  note: 'Rooms are summed before the allowance and box rounding. Use separate calculations for rooms with a different product.',
};

export const WALL_WORDS: AreaWords = {
  item: 'Wall', second: 'Height', exclusion: 'Opening', exclusionPlaceholder: 'e.g. Window', measure: 'Measure walls',
  note: 'Walls are summed before the allowance and package rounding. Deduct only openings you will not cover.',
};

export function AreaInputs({ totalLabel = 'Net area to cover', allowRooms = true, words = ROOM_WORDS }: { totalLabel?: string; allowRooms?: boolean; words?: AreaWords }) {
  const f = useForm();
  const s = f.state as AreaState;
  const len = LENGTH_LABEL[s.unit];
  const area = AREA_LABEL[AREA_OF[s.unit]];
  const setRooms = (rooms: RoomState[]) => f.set('rooms', rooms);

  return (
    <div className="space-y-4">
      {allowRooms && (
        <Segmented path="areaMode" label="How will you enter the area?" options={[{ value: 'rooms', label: words.measure }, { value: 'total', label: 'Enter total area' }]} />
      )}
      {s.areaMode === 'total' || !allowRooms ? (
        <NumberField path="totalArea" label={totalLabel} unit={area} hint="Net area after deducting anything not covered." />
      ) : (
        <div className="space-y-3">
          {s.rooms.map((room, i) => (
            <fieldset key={room.id} className="rounded-[10px] border border-slate-200 p-3 sm:p-4">
              <legend className="px-1 text-sm font-semibold text-navy-900">{room.label || `${words.item} ${i + 1}`}</legend>
              <div className="grid gap-3 sm:grid-cols-[1.3fr_1fr_1fr]">
                <TextField path={`rooms.${i}.label`} label="Name" placeholder={`${words.item} ${i + 1}`} maxLength={60} />
                <NumberField path={`rooms.${i}.length`} label="Length" unit={len} />
                <NumberField path={`rooms.${i}.width`} label={words.second} unit={len} />
              </div>
              {room.exclusions.length > 0 && (
                <div className="mt-3 space-y-2 border-l-2 border-amber-500 pl-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">{words.exclusion}s (not covered)</p>
                  {room.exclusions.map((ex, j) => (
                    <div key={ex.id} className="grid items-end gap-3 sm:grid-cols-[1.3fr_1fr_1fr_auto]">
                      <TextField path={`rooms.${i}.exclusions.${j}.label`} label={words.exclusion} placeholder={words.exclusionPlaceholder} maxLength={60} />
                      <NumberField path={`rooms.${i}.exclusions.${j}.length`} label="Length" unit={len} />
                      <NumberField path={`rooms.${i}.exclusions.${j}.width`} label={words.second} unit={len} />
                      <button type="button" className="btn btn-ghost btn-sm mb-1" onClick={() => f.set(`rooms.${i}.exclusions`, room.exclusions.filter((_, k) => k !== j))} aria-label={`Remove ${words.exclusion.toLowerCase()} ${j + 1} from ${room.label || `${words.item.toLowerCase()} ${i + 1}`}`}>Remove</button>
                    </div>
                  ))}
                  <p className="text-xs text-slate-600">{words.exclusion}s must sit inside the {words.item.toLowerCase()} and not overlap each other — the tool cannot check positions.</p>
                </div>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => f.set(`rooms.${i}.exclusions`, [...room.exclusions, newRect()])}>+ Add {words.exclusion.toLowerCase()}</button>
                {s.rooms.length > 1 && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRooms(s.rooms.filter((_, k) => k !== i))} aria-label={`Remove ${words.item.toLowerCase()}: ${room.label || `${words.item} ${i + 1}`}`}>Remove {words.item.toLowerCase()}</button>
                )}
              </div>
            </fieldset>
          ))}
          {s.rooms.length < 30 && (
            <button type="button" className="btn btn-ghost w-full border-dashed" onClick={() => setRooms([...s.rooms, newRoom()])}>+ Add another {words.item.toLowerCase()}</button>
          )}
          <p className="text-sm text-slate-600">{words.note}</p>
        </div>
      )}
    </div>
  );
}
