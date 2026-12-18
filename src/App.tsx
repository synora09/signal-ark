import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { ActionCard } from './components/ActionCard';
import { BulletinsSection } from './components/BulletinsSection';
import { CheckinsSection } from './components/CheckinsSection';
import {
  AlertTriangleIcon,
  NewspaperIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from './components/Icons';
import { MySosList } from './components/MySosList';
import { OnboardingGuide } from './components/OnboardingGuide';
import { ResponderDashboard } from './components/ResponderDashboard';
import { SosForm, type SosFormValues } from './components/SosForm';
import { StatusBar, type AppRoute } from './components/StatusBar';
import { Toast } from './components/Toast';
import { useNetworkStatus } from './hooks/useNetworkStatus';
import {
  buildInjectedConflictBulletin,
  detectBulletinConflicts,
  sortBulletins,
} from './lib/bulletinConflicts';
import { fetchAllBulletins, publishBulletin } from './lib/bulletinSync';
import { fetchAllCheckins, syncQueuedCheckins } from './lib/checkinSync';
import {
  getAllCheckinsLocally,
  getAllLocalSos,
  saveCheckinLocally,
  saveSosLocally,
} from './lib/db';
import { ensureDemoScenarioLoaded } from './lib/demoSync';
import {
  createSosId,
  fetchResponderSos,
  syncQueuedSos,
  updateResponderSosStatus,
} from './lib/sosSync';
import type { Bulletin } from './types/bulletin';
import type { Checkin, CheckinStatus } from './types/checkin';
import type { ToastMessage } from './types/network';
import type { SosRequest } from './types/sos';

type HomeSection = 'sos' | 'bulletins' | 'safe';

const ONBOARDING_DISMISSED_KEY = 'signal-ark:onboarding-dismissed-v1';

function readRouteFromLocation(): AppRoute {
  if (typeof window === 'undefined') return '/';
  return window.location.pathname.startsWith('/responder') ? '/responder' : '/';
}

function readOnboardingDismissed(): boolean {
  try {
    return window.localStorage.getItem(ONBOARDING_DISMISSED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function App() {
  const {
    browserOnline,
    simulatedOutage,
    effectiveOnline,
    toggleSimulatedOutage,
  } = useNetworkStatus();

  const [route, setRoute] = useState<AppRoute>(() => readRouteFromLocation());
  const [activeSection, setActiveSection] = useState<HomeSection>('sos');
  const [showOnboarding, setShowOnboarding] = useState<boolean>(
    () => !readOnboardingDismissed(),
  );
  const [swCached, setSwCached] = useState(false);

  // Domain state
  const [mySosList, setMySosList] = useState<SosRequest[]>([]);
  const [responderSosList, setResponderSosList] = useState<SosRequest[]>([]);
  const [bulletins, setBulletins] = useState<Bulletin[]>([]);
  const [checkins, setCheckins] = useState<Checkin[]>([]);

  // UI loading & feedback states
  const [isSubmittingSos, setIsSubmittingSos] = useState(false);
  const [isSubmittingCheckin, setIsSubmittingCheckin] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isLoadingBulletins, setIsLoadingBulletins] = useState(false);
  const [isInjectingConflict, setIsInjectingConflict] = useState(false);
  const [isLoadingResponder, setIsLoadingResponder] = useState(false);
  const [updatingSosId, setUpdatingSosId] = useState<string | null>(null);
  const [isLoadingDemo, setIsLoadingDemo] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const effectiveOnlineRef = useRef(effectiveOnline);
  effectiveOnlineRef.current = effectiveOnline;

  const routeRef = useRef(route);
  routeRef.current = route;

  const showToast = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'info') => {
      setToast({ id: Date.now(), text, tone });
    },
    [],
  );

  // Auto-dismiss toasts after 4 seconds
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Listen to browser back/forward navigation between / and /responder
  useEffect(() => {
    const onPopState = () => setRoute(readRouteFromLocation());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((nextRoute: AppRoute) => {
    setRoute(nextRoute);
    if (window.location.pathname !== nextRoute) {
      window.history.pushState(null, '', nextRoute);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Register PWA service worker
  useEffect(() => {
    try {
      registerSW({
        immediate: true,
        onOfflineReady() {
          setSwCached(true);
          showToast('App shell cached — ready to open offline.', 'success');
        },
      });
    } catch {
      // Service worker unsupported in this environment
    }
  }, [showToast]);

  const reloadAllViews = useCallback(async () => {
    const online = effectiveOnlineRef.current;
    const isResponderView = routeRef.current === '/responder';
    setIsLoadingBulletins(true);
    if (isResponderView) {
      setIsLoadingResponder(true);
    }
    try {
      const [localSos, buls, chks, respSos] = await Promise.all([
        getAllLocalSos(),
        fetchAllBulletins(online),
        fetchAllCheckins(online),
        isResponderView ? fetchResponderSos(online) : Promise.resolve(null),
      ]);
      setMySosList(localSos);
      setBulletins(sortBulletins(buls));
      setCheckins(chks);
      if (respSos !== null) {
        setResponderSosList(respSos);
      }
    } finally {
      setIsLoadingBulletins(false);
      setIsLoadingResponder(false);
    }
  }, []);

  const runSync = useCallback(
    async (notifyOnSuccess = true) => {
      if (!effectiveOnlineRef.current) return;

      setIsSyncing(true);
      try {
        const [sosRes, chkRes] = await Promise.all([
          syncQueuedSos(effectiveOnlineRef.current),
          syncQueuedCheckins(effectiveOnlineRef.current),
        ]);

        const isResponderView = routeRef.current === '/responder';
        const [localSos, chks, respSos] = await Promise.all([
          getAllLocalSos(),
          fetchAllCheckins(effectiveOnlineRef.current),
          isResponderView
            ? fetchResponderSos(effectiveOnlineRef.current)
            : Promise.resolve(null),
        ]);
        setMySosList(localSos);
        setCheckins(chks);
        if (respSos !== null) {
          setResponderSosList(respSos);
        }

        const combinedError = sosRes.errorMessage || chkRes.errorMessage || null;
        setSyncError(combinedError);

        if (notifyOnSuccess && sosRes.syncedCount + chkRes.syncedCount > 0) {
          showToast('Synced!', 'success');
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [showToast],
  );

  // Initial load: seed demo scenario on first visit if empty, then load all views
  useEffect(() => {
    let active = true;
    async function init() {
      await ensureDemoScenarioLoaded(effectiveOnlineRef.current, false);
      if (!active) return;
      await reloadAllViews();
    }
    void init();
    return () => {
      active = false;
    };
  }, [reloadAllViews]);

  // Auto-sync on load, when browser goes online, and when Simulate Outage turns off
  useEffect(() => {
    if (!effectiveOnline) return;
    void runSync(true);
    void reloadAllViews();
  }, [effectiveOnline, runSync, reloadAllViews]);

  // Auto-sync every 15 seconds while effectively online
  useEffect(() => {
    if (!effectiveOnline) return;
    const intervalId = window.setInterval(() => {
      void runSync(true);
    }, 15_000);
    return () => window.clearInterval(intervalId);
  }, [effectiveOnline, runSync]);

  // Fetch responder queue only when viewing /responder
  useEffect(() => {
    if (route !== '/responder') return;
    let active = true;
    setIsLoadingResponder(true);
    void fetchResponderSos(effectiveOnlineRef.current)
      .then((rows) => {
        if (active) setResponderSosList(rows);
      })
      .finally(() => {
        if (active) setIsLoadingResponder(false);
      });
    return () => {
      active = false;
    };
  }, [route]);

  // Total offline queue count across SOS requests + check-ins
  const queuedSosCount = mySosList.filter((item) => item.status === 'queued').length;
  const queuedCheckinsCount = checkins.filter(
    (item) => item.sync_state === 'queued',
  ).length;
  const totalQueuedCount = queuedSosCount + queuedCheckinsCount;

  const conflicts = useMemo(
    () => detectBulletinConflicts(bulletins),
    [bulletins],
  );

  const handleToggleOutage = () => {
    const next = !simulatedOutage;
    toggleSimulatedOutage();
    showToast(
      next
        ? 'Outage simulation enabled: app forced offline.'
        : 'Outage simulation ended: connectivity restored.',
      next ? 'warning' : 'success',
    );
  };

  const handleDismissOnboarding = () => {
    setShowOnboarding(false);
    try {
      window.localStorage.setItem(ONBOARDING_DISMISSED_KEY, 'true');
    } catch {
      // Ignore storage errors
    }
  };

  const handleSosSubmit = async (values: SosFormValues) => {
    setIsSubmittingSos(true);
    try {
      const newRequest: SosRequest = {
        id: createSosId(),
        need_type: values.need_type,
        people_count: values.people_count,
        note: values.note,
        lat: values.lat,
        lng: values.lng,
        status: 'queued',
        created_at_client: new Date().toISOString(),
        synced_at: null,
        was_queued: !effectiveOnline,
        last_error: null,
      };

      await saveSosLocally(newRequest);
      setMySosList(await getAllLocalSos());

      if (!effectiveOnline) {
        showToast('Saved offline, will send when connected', 'warning');
        return;
      }

      setIsSyncing(true);
      try {
        const result = await syncQueuedSos(true);
        setMySosList(await getAllLocalSos());
        setSyncError(result.errorMessage);
        if (result.syncedCount > 0) {
          showToast('Synced!', 'success');
        } else {
          showToast('Saved offline, will send when connected', 'warning');
        }
      } finally {
        setIsSyncing(false);
      }
    } finally {
      setIsSubmittingSos(false);
    }
  };

  const handleCheckinSubmit = async (values: {
    name: string;
    status: CheckinStatus;
    note: string;
  }) => {
    setIsSubmittingCheckin(true);
    try {
      const newCheckin: Checkin = {
        id: createSosId(),
        name: values.name,
        status: values.status,
        note: values.note,
        created_at_client: new Date().toISOString(),
        synced_at: null,
        sync_state: 'queued',
        last_error: null,
      };

      await saveCheckinLocally(newCheckin);
      setCheckins(await getAllCheckinsLocally());

      if (!effectiveOnline) {
        showToast('Saved offline, will send when connected', 'warning');
        return;
      }

      setIsSyncing(true);
      try {
        const result = await syncQueuedCheckins(true);
        setCheckins(await fetchAllCheckins(true));
        setSyncError(result.errorMessage);
        if (result.syncedCount > 0) {
          showToast('Synced!', 'success');
        } else {
          showToast('Saved offline, will send when connected', 'warning');
        }
      } finally {
        setIsSyncing(false);
      }
    } finally {
      setIsSubmittingCheckin(false);
    }
  };

  const handleInjectConflict = async () => {
    setIsInjectingConflict(true);
    try {
      const injected = buildInjectedConflictBulletin(bulletins, createSosId);
      const { syncedToServer } = await publishBulletin(injected, effectiveOnline);
      setBulletins((prev) => sortBulletins([injected, ...prev]));
      showToast(
        syncedToServer
          ? 'Conflicting alert injected & synced — check Conflict detected card!'
          : 'Conflicting alert injected locally — check Conflict detected card!',
        'warning',
      );
    } finally {
      setIsInjectingConflict(false);
    }
  };

  const handleResponderUpdate = async (
    id: string,
    nextStatus: 'acknowledged' | 'resolved',
  ) => {
    setUpdatingSosId(id);
    try {
      const res = await updateResponderSosStatus(
        id,
        nextStatus,
        effectiveOnline,
      );
      setResponderSosList(await fetchResponderSos(effectiveOnline));
      setMySosList(await getAllLocalSos());
      showToast(
        res.syncedToServer
          ? `SOS marked ${nextStatus}.`
          : `SOS marked ${nextStatus} locally (offline/fallback).`,
        res.syncedToServer ? 'success' : 'warning',
      );
    } finally {
      setUpdatingSosId(null);
    }
  };

  const handleLoadDemo = async () => {
    setIsLoadingDemo(true);
    try {
      const res = await ensureDemoScenarioLoaded(effectiveOnline, true);
      await reloadAllViews();
      showToast(
        res.syncedToServer
          ? 'Flood demo scenario loaded & synced (12 SOS, 8 bulletins, 10 check-ins).'
          : 'Flood demo scenario loaded locally (12 SOS, 8 bulletins, 10 check-ins).',
        'success',
      );
    } finally {
      setIsLoadingDemo(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-slate-950 text-slate-100">
      <StatusBar
        route={route}
        effectiveOnline={effectiveOnline}
        browserOnline={browserOnline}
        simulatedOutage={simulatedOutage}
        queuedCount={totalQueuedCount}
        onToggleOutage={handleToggleOutage}
        onNavigate={navigate}
      />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6 sm:py-8">
        {route === '/responder' ? (
          <ResponderDashboard
            items={responderSosList}
            effectiveOnline={effectiveOnline}
            isLoading={isLoadingResponder}
            updatingId={updatingSosId}
            onRefresh={() => void reloadAllViews()}
            onUpdateStatus={(id, next) => void handleResponderUpdate(id, next)}
            onBackHome={() => navigate('/')}
          />
        ) : (
          <>
            {/* Onboarding 3-step guide on first visit */}
            {showOnboarding && (
              <OnboardingGuide
                onDismiss={handleDismissOnboarding}
                onJumpToBulletins={() => setActiveSection('bulletins')}
                onToggleOutage={handleToggleOutage}
                simulatedOutage={simulatedOutage}
              />
            )}

            {/* Self-explanatory intro + Demo Scenario button */}
            <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-300 ring-1 ring-amber-500/30">
                  Emergency Communication Network
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-slate-400">
                    {swCached
                      ? 'PWA Cache: Ready offline'
                      : 'PWA Cache: Active in build'}
                  </span>
                  {!showOnboarding && (
                    <button
                      type="button"
                      onClick={() => setShowOnboarding(true)}
                      className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
                    >
                      Show Guide
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleLoadDemo()}
                    disabled={isLoadingDemo}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25 disabled:opacity-60"
                  >
                    <SparklesIcon className="h-3.5 w-3.5" />
                    <span>
                      {isLoadingDemo ? 'Loading Demo…' : 'Load demo scenario'}
                    </span>
                  </button>
                </div>
              </div>

              <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-50 sm:text-3xl">
                Stay connected when networks fail.
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
                Signal Ark is an offline-first emergency PWA. Send SOS requests,
                verify conflicting bulletins, and post safety check-ins — even
                during a total communication blackout. No login required.
              </p>
            </section>

            {/* Three primary big action buttons */}
            <section aria-label="Primary emergency actions">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <ActionCard
                  title="Send SOS"
                  description="Request medical, rescue, shelter, or food/water help. Queues offline automatically."
                  badge="Urgent"
                  accent="sos"
                  icon={<AlertTriangleIcon className="h-6 w-6" />}
                  onClick={() => setActiveSection('sos')}
                />
                <ActionCard
                  title="Check Bulletins"
                  description={`Read verified updates${conflicts.length > 0 ? ` (${conflicts.length} conflict${conflicts.length === 1 ? '' : 's'} flagged)` : ''} and detect contradictions.`}
                  badge="Verified Info"
                  accent="bulletins"
                  icon={<NewspaperIcon className="h-6 w-6" />}
                  onClick={() => setActiveSection('bulletins')}
                />
                <ActionCard
                  title="I'm Safe"
                  description="Post a safety check-in or search by name to confirm loved ones are okay."
                  badge="Check-In"
                  accent="safe"
                  icon={<ShieldCheckIcon className="h-6 w-6" />}
                  onClick={() => setActiveSection('safe')}
                />
              </div>
            </section>

            {/* Active workflow panel */}
            {activeSection === 'sos' && (
              <SosForm
                effectiveOnline={effectiveOnline}
                isSubmitting={isSubmittingSos}
                onSubmit={handleSosSubmit}
              />
            )}

            {activeSection === 'bulletins' && (
              <BulletinsSection
                bulletins={bulletins}
                conflicts={conflicts}
                isLoading={isLoadingBulletins}
                isInjecting={isInjectingConflict}
                onInjectConflict={() => void handleInjectConflict()}
              />
            )}

            {activeSection === 'safe' && (
              <CheckinsSection
                checkins={checkins}
                effectiveOnline={effectiveOnline}
                isSubmitting={isSubmittingCheckin}
                onSubmitCheckin={handleCheckinSubmit}
              />
            )}

            {/* Always show My SOS requests on Home */}
            <MySosList
              items={mySosList}
              effectiveOnline={effectiveOnline}
              isSyncing={isSyncing}
              syncError={syncError}
              onSyncNow={() => void runSync(true)}
            />
          </>
        )}
      </main>

      <footer className="border-t border-slate-900 px-4 py-4 text-center text-xs text-slate-500">
        Signal Ark • Offline-First Emergency Communication PWA • Citizen View (/)
        &amp; Responder Dispatch (/responder)
      </footer>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

export default App;
