import { useId } from "react";

interface RadioChipsProps<T> {
  legend: string;
  options: readonly { value: T; name: string }[];
  picked: T;
  onPick: (value: T) => void;
}

/** 이름이 보이는 라디오 칩 한 묶음. 탭으로 묶음 사이를, 화살표로 묶음 안을 옮긴다 */
export function RadioChips<T extends string | number | null>({ legend, options, picked, onPick }: RadioChipsProps<T>) {
  const group = useId();
  return (
    <fieldset className="needs-script">
      <legend className="mb-2 text-[15px] text-on-surface-variant">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(({ value, name }) => (
          <label key={name} className="pick-chip">
            <input type="radio" autoComplete="off" name={group} value={String(value)} className="sr-only" checked={picked === value} onChange={() => onPick(value)} />
            {name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
