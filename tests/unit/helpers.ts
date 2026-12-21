// Test doubles for the Form Logics runtime: an event bus with priorities (like form-js's),
// a form whose `_setState` fires `changed` with the whole state (like form-js's), and a
// small injector that wires every runtime service the way the viewer module does.
import { FeelContextProvider } from '../../src/formjs/feel/context';
import { FormAccess } from '../../src/formjs/runtime/formAccess';
import { RecordHistory, type RecordHistoryData } from '../../src/formjs/runtime/recordHistory';
import { BindingEvaluator, LatestBindingEvaluator } from '../../src/formjs/runtime/bindingEvaluators';
import { RecordAutoFillEvaluator } from '../../src/formjs/runtime/RecordAutoFillEvaluator';
import {
  DisabledEvaluator, HideEvaluator, PersistentEvaluator, ReadonlyEvaluator, RequiredEvaluator, ShowLatestValueEvaluator
} from '../../src/formjs/runtime/ruleEvaluators';
import { FormLogicsRuntime } from '../../src/formjs/runtime/FormLogicsRuntime';

type Listener = { priority: number; cb: (e: any) => any };

export function createEventBus() {
  const listeners = new Map<string, Listener[]>();
  const bus = {
    fired: [] as string[],
    on(events: string | string[], priority: any, cb?: any) {
      if (typeof priority === 'function') { cb = priority; priority = 1000; }
      for (const e of Array.isArray(events) ? events : [events]) {
        const list = [...(listeners.get(e) || []), { priority, cb }];
        list.sort((a, b) => b.priority - a.priority);
        listeners.set(e, list);
      }
    },
    off(events: string | string[], cb: any) {
      for (const e of Array.isArray(events) ? events : [events]) listeners.set(e, (listeners.get(e) || []).filter((l) => l.cb !== cb));
    },
    fire(type: string, payload: Record<string, any> = {}) {
      bus.fired.push(type);
      const event = { ...payload, type };
      for (const l of [...(listeners.get(type) || [])]) l.cb(event);
      return event;
    }
  };
  return bus;
}

export type TestBus = ReturnType<typeof createEventBus>;

export function createForm(schema: any, data: Record<string, any> = {}, properties: Record<string, any> = {}, bus = createEventBus()) {
  let state: any = { schema: structuredClone(schema), data: { ...data }, initialData: { ...data }, properties, errors: {} };
  const form = {
    _getState: () => state,
    _setState(patch: any) {
      state = { ...state, ...patch };
      bus.fire('changed', state);
    }
  };
  return { eventBus: bus, form, getState: () => state };
}

export interface RuntimeOptions {
  properties?: Record<string, any>;
  record?: RecordHistoryData;
  viewerCommands?: any;
  /** construct only these services (default: all) */
  only?: string[];
}

/** Everything the viewer module wires, with a fake form. Starts like an import. */
export function createRuntime(schema: any, data: Record<string, any> = {}, options: RuntimeOptions = {}) {
  const { eventBus, form, getState } = createForm(schema, data, options.properties);
  const services: Record<string, any> = { eventBus, form };
  const injector = {
    get(name: string, strict = true) {
      if (name in services) return services[name];
      if (strict) throw new Error(`No provider for "${name}"`);
      return null;
    }
  };
  services.injector = injector;
  if (options.viewerCommands) services.viewerCommands = options.viewerCommands;
  const access = (services.formAccess = new FormAccess(form, eventBus));
  const provider = (services.feelContextProvider = new FeelContextProvider(eventBus));
  const records = (services.recordHistory = new RecordHistory(eventBus));
  const want = (name: string) => !options.only || options.only.includes(name);
  if (want('latestBindingEvaluator')) services.latestBindingEvaluator = new LatestBindingEvaluator(eventBus, access, provider);
  if (want('bindingEvaluator')) services.bindingEvaluator = new BindingEvaluator(eventBus, access, provider);
  if (want('recordAutoFillEvaluator')) services.recordAutoFillEvaluator = new RecordAutoFillEvaluator(eventBus, access, provider, records);
  if (want('hideEvaluator')) services.hideEvaluator = new HideEvaluator(eventBus as any, access, provider);
  if (want('disabledEvaluator')) services.disabledEvaluator = new DisabledEvaluator(eventBus as any, access, provider);
  if (want('readonlyEvaluator')) services.readonlyEvaluator = new ReadonlyEvaluator(eventBus as any, access, provider);
  if (want('requiredEvaluator')) services.requiredEvaluator = new RequiredEvaluator(eventBus, access, provider, injector);
  if (want('persistentEvaluator')) services.persistentEvaluator = new PersistentEvaluator(eventBus as any, access, provider);
  if (want('showLatestValueEvaluator')) services.showLatestValueEvaluator = new ShowLatestValueEvaluator(eventBus as any, access, provider);
  services.formLogics = new FormLogicsRuntime(eventBus as any, access, provider, injector);

  // like Form: form.init, then importSchema's _setState (fires `changed`)
  records.load(options.record || {});
  form._setState({});

  return {
    ...services,
    eventBus,
    form,
    getState,
    data: () => getState().data,
    schema: () => getState().schema,
    /** a user edit: form-js writes the value and fires `changed` */
    setValue(key: string, value: unknown) {
      form._setState({ data: { ...getState().data, [key]: value } });
    },
    setProperty(key: string, value: unknown) {
      form._setState({ properties: { ...getState().properties, [key]: value } });
    }
  } as Record<string, any> & { eventBus: TestBus; getState(): any; data(): any; schema(): any; setValue(k: string, v: unknown): void; setProperty(k: string, v: unknown): void };
}

/** Wait for pending promises (async record lookups). */
export const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
