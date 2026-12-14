import { createContext, useContext, type ReactNode } from 'react';
import { getIn } from '@/utils/path';

export interface FormApi {
  toolId: string;
  state: unknown;
  set: (path: string, value: unknown) => void;
  touch: (path: string) => void;
  errorFor: (path: string) => string | undefined;
}

const Ctx = createContext<FormApi | null>(null);
export const FormProvider = ({ value, children }: { value: FormApi; children: ReactNode }) => <Ctx.Provider value={value}>{children}</Ctx.Provider>;

export function useForm(): FormApi {
  const c = useContext(Ctx);
  if (!c) throw new Error('Field used outside FormProvider');
  return c;
}

export const fieldId = (toolId: string, path: string) => `${toolId.toLowerCase()}-${path.replace(/\./g, '-')}`;

export function useField<T = string>(path: string) {
  const f = useForm();
  return {
    id: fieldId(f.toolId, path),
    value: getIn(f.state, path) as T,
    error: f.errorFor(path),
    onChange: (v: T) => f.set(path, v),
    onBlur: () => f.touch(path),
  };
}
