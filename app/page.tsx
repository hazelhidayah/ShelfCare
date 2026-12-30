"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { BarcodeMatch, CalendarCheckIn, NewProduct, Product, RoutinePeriod, RoutineStep } from "@/src/domain/models";
import { useAppServices } from "./providers";
import { useAuthSession } from "@/src/features/auth/auth-session-context";
import { useProductTracking } from "@/src/features/products/use-product-tracking";
import { useRoutine } from "@/src/features/routines/use-routine";
import { RoutineEditorSheet } from "@/src/features/routines/routine-editor-sheet";
import { useBarcode } from "@/src/features/barcode/use-barcode";
import { ProductCard } from "@/src/features/products/product-card";
import { ProductSheet } from "@/src/features/products/product-sheet";
import { AddProductChoiceSheet } from "@/src/features/products/add-product-choice-sheet";
import { ScannerSheet } from "@/src/features/barcode/scanner-sheet";
import { ProductDetailsSheet } from "@/src/features/products/product-details-sheet";
import { InsightNotebookSheet } from "@/src/features/insights/insight-notebook-sheet";
import { useInsights } from "@/src/features/insights/use-insights";
import { useCalendar } from "@/src/features/calendar/use-calendar";
import { CheckInSheet } from "@/src/features/calendar/check-in-sheet";
import { MonthCalendarSheet } from "@/src/features/calendar/month-calendar-sheet";
import { AccountSheet } from "@/src/features/auth/account-sheet";
import { AccountAccessCard } from "@/src/features/auth/account-access-card";
import { exportShelfCareData } from "@/src/features/auth/export-local-data";
import { ProfileEditorSheet } from "@/src/features/auth/profile-editor-sheet";
import { HelpSheet, SkinProfileSheet } from "@/src/features/auth/preferences-sheets";
import { ArrowRight, Bell, BookHeart, CalendarPlus, CircleHelp, Clock3, Copy, Grid2X2, HardDrive, Heart, Home, List, Moon, PackagePlus, PencilLine, Plus, ScanBarcode, Search, ShieldCheck, SmilePlus, Sun, UserRound } from "lucide-react";
import { dateFromKey } from "@/src/domain/date";
import { daysUntilProductExpiry } from "@/src/domain/product-life";
import { ShelfIcon } from "@/src/ui/nav-icons";
import { readDatabaseRecord, writeDatabaseRecord } from "@/src/platform/shelfcare-database";
import { NotificationSettingsSheet } from "@/src/features/notifications/notification-settings-sheet";
import { updatePushSchedule, type RoutineReminderTimes } from "@/src/features/notifications/push-client";

type Tab = "Today" | "Shelf" | "Routine" | "You";
type Overlay = "add-choice" | "add" | "scan" | "notebook" | "checkin" | "calendar" | "account" | "routine-editor" | "profile-editor" | "skin-profile" | "help" | "notifications" | null;

export default function ShelfCareApp() {
  const services = useAppServices();
  const authSession = useAuthSession();
  const productFeature = useProductTracking(services.products);
  const morningRoutine = useRoutine(services.routines, "morning");
  const nightRoutine = useRoutine(services.routines, "night");
  const barcodeFeature = useBarcode(services.barcode);
  const calendarFeature = useCalendar(services.calendar);
  const insightFeature = useInsights(services.insights, calendarFeature.selectedDate);
  const { products, shelfScore } = productFeature;
  const [activeTab, setActiveTab] = useState<Tab>("Today");
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [prefill, setPrefill] = useState<BarcodeMatch | null>(null);
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState("All");
  const [shelfLayout, setShelfLayout] = useState<"grid" | "list">("grid");
  const [searchQuery, setSearchQuery] = useState("");
  const [routinePeriod, setRoutinePeriod] = useState<RoutinePeriod>("morning");
  const [profileName, setProfileName] = useState("Nessa");
  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [skinType, setSkinType] = useState("Combination");
  const [skinGoals, setSkinGoals] = useState<string[]>(["Improve hydration", "Brighten complexion"]);
  const [hydrated, setHydrated] = useState(false);
  const returnFocus = useRef<HTMLElement | null>(null);
  const filterListRef = useRef<HTMLDivElement | null>(null);
  const lastPushSchedule = useRef("");
  const sheetOpen = Boolean(overlay || selectedProduct);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setHydrated(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const requestedTab = new URLSearchParams(window.location.search).get("tab");
    if (requestedTab !== "Today" && requestedTab !== "Shelf" && requestedTab !== "Routine" && requestedTab !== "You") return;
    const frame = window.requestAnimationFrame(() => setActiveTab(requestedTab));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    filterListRef.current?.scrollTo({ left: 0, behavior: "smooth" });
  }, [filter]);

  useEffect(() => {
    if (sheetOpen && !returnFocus.current) returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!sheetOpen && returnFocus.current) { const target = returnFocus.current; returnFocus.current = null; window.requestAnimationFrame(() => target.focus({ preventScroll: true })); }
  }, [sheetOpen]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const saved = JSON.parse(await readDatabaseRecord("shelflife.profile") ?? "null") as unknown;
        if (cancelled || typeof saved !== "object" || saved === null) return;
        if ("name" in saved && typeof saved.name === "string" && saved.name.trim()) setProfileName(saved.name.trim());
        if ("imageUrl" in saved && (typeof saved.imageUrl === "string" || saved.imageUrl === null)) setProfileImage(saved.imageUrl);
        if ("skinType" in saved && typeof saved.skinType === "string") setSkinType(saved.skinType);
        if ("skinGoals" in saved && Array.isArray(saved.skinGoals) && saved.skinGoals.every((goal) => typeof goal === "string")) setSkinGoals(saved.skinGoals);
      } catch { /* Keep the safe default profile when older data is malformed. */ }
    })();
    return () => { cancelled = true; };
  }, []);

  const flash = useCallback((message: string) => { setNotice(message); window.setTimeout(() => setNotice(""), 2600); }, []);
  const pushScheduleVersion = JSON.stringify(products.map(({ id, expiresOn, openedOn, shelfLifeMonths, remindOnExpiry, remindAfterOpening }) => [id, expiresOn, openedOn, shelfLifeMonths, remindOnExpiry, remindAfterOpening]));

  useEffect(() => {
    if (!hydrated || productFeature.loading) return;
    let cancelled = false;
    void (async () => {
      const savedDevice = JSON.parse(await readDatabaseRecord("shelflife.push.v1") ?? "null") as { token?: string } | null;
      if (!savedDevice?.token || cancelled) return;
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      const version = `${pushScheduleVersion}|${morningRoutine.steps.length}|${nightRoutine.steps.length}|${timezone}`;
      if (version === lastPushSchedule.current) return;
      const savedTimes = JSON.parse(await readDatabaseRecord("shelflife.push.preferences.v1") ?? "null") as Partial<RoutineReminderTimes> | null;
      await updatePushSchedule(products, {
        morningTime: morningRoutine.steps.length ? savedTimes?.morningTime ?? null : null,
        nightTime: nightRoutine.steps.length ? savedTimes?.nightTime ?? null : null,
      });
      if (!cancelled) lastPushSchedule.current = version;
    })().catch(() => { if (!cancelled) flash("Your data was saved, but this device’s push reminders could not be refreshed."); });
    return () => { cancelled = true; };
  }, [hydrated, productFeature.loading, pushScheduleVersion, products, morningRoutine.steps.length, nightRoutine.steps.length, flash]);
  const openAdd = () => { setPrefill(null); setOverlay("add-choice"); };
  const addProduct = async (input: NewProduct) => {
    const result = await productFeature.add(input);
    if (!result.ok) { flash(result.error.message); return; }
    setOverlay(null); setPrefill(null); setActiveTab("Shelf"); flash(`${result.value.name} added to your shelf`);
  };
  const lookupBarcode = async (barcode: string) => {
    const match = await barcodeFeature.lookup(barcode);
    if (match) { setPrefill(match); setOverlay("add"); flash("Barcode found — details ready"); }
  };
  const toggleInsight = async () => {
    const result = await insightFeature.toggleDailyFavourite();
    if (!result) return;
    flash(result.ok ? (result.value.favourite ? "Saved to your insight notebook" : "Removed from your notebook") : result.error.message);
  };
  const saveCheckIn = async (input: CalendarCheckIn) => {
    const result = await calendarFeature.saveCheckIn(input);
    if (!result.ok) { flash(result.error.message); return; }
    setOverlay(null);
    flash("Daily check-in saved");
  };
  const toggleProductFavourite = async (product: Product) => {
    const result = await productFeature.setFavourite(product.id, !product.favourite);
    flash(result.ok ? (result.value.favourite ? "Added to favourite products" : "Removed from favourites") : result.error.message);
  };
  const updateProduct = async (changes: Partial<Pick<Product, "openedOn" | "expiresOn" | "shelfLifeMonths" | "remindOnExpiry" | "remindAfterOpening" | "ingredients">>) => {
    if (!selectedProduct) return false;
    const result = await services.products.update(selectedProduct.id, changes);
    if (!result.ok) { flash(result.error.message); return false; }
    setSelectedProduct(result.value);
    await productFeature.refresh();
    flash("Product details updated");
    return true;
  };
  const saveRoutine = async (nextSteps: readonly RoutineStep[]) => {
    const result = await routineFeature.replace(nextSteps);
    if (!result.ok) { flash(result.error.message); return; }
    setOverlay(null); flash(`${routinePeriod === "morning" ? "Morning" : "Night"} routine updated`);
  };
  const copyOtherRoutine = async () => {
    const source = routinePeriod === "morning" ? nightRoutine.steps : morningRoutine.steps;
    const copied = source.map((step, index) => ({ ...step, id: `${routinePeriod}-${Date.now()}-${index}`, complete: false }));
    const result = await routineFeature.replace(copied);
    flash(result.ok ? `${routinePeriod === "morning" ? "Night" : "Morning"} routine copied` : result.error.message);
  };
  const saveProfile = async (profile: { name: string; imageUrl: string | null }) => {
    let existing: Record<string, unknown> = {};
    try {
      const parsed = JSON.parse(await readDatabaseRecord("shelflife.profile") ?? "null") as unknown;
      if (typeof parsed === "object" && parsed !== null) existing = parsed as Record<string, unknown>;
    } catch { /* Replace malformed profile data with the validated edit. */ }
    try {
      await writeDatabaseRecord("shelflife.profile", JSON.stringify({ ...existing, ...profile }));
      setProfileName(profile.name); setProfileImage(profile.imageUrl); setOverlay(null); flash("Profile updated");
    } catch { flash("Your profile photo could not be saved. Try a smaller image."); }
  };
  const saveSkinProfile = async (nextSkin: string, nextGoals: readonly string[]) => {
    let existing: Record<string, unknown> = {};
    try { const parsed = JSON.parse(await readDatabaseRecord("shelflife.profile") ?? "null") as unknown; if (typeof parsed === "object" && parsed !== null) existing = parsed as Record<string, unknown>; } catch { /* Replace malformed data. */ }
    try {
      await writeDatabaseRecord("shelflife.profile", JSON.stringify({ ...existing, name: profileName, imageUrl: profileImage, skinType: nextSkin, skinGoals: nextGoals }));
      setSkinType(nextSkin); setSkinGoals([...nextGoals]); setOverlay(null); flash("Skin profile updated");
    } catch { flash("Your skin profile could not be saved on this device."); }
  };

  const tabs: Array<{ name: Tab | "Add"; icon: React.ReactNode }> = [
    { name: "Today", icon: <Home className="nav-icon" /> },
    { name: "Shelf", icon: <ShelfIcon className="nav-icon" /> },
    { name: "Add", icon: <Plus className="nav-icon" /> },
    { name: "Routine", icon: <Clock3 className="nav-icon" /> },
    { name: "You", icon: <UserRound className="nav-icon" /> },
  ];
  const routineFeature = routinePeriod === "morning" ? morningRoutine : nightRoutine;
  const { steps, doneCount } = routineFeature;
  const otherRoutine = routinePeriod === "morning" ? nightRoutine : morningRoutine;
  const selectedDiaryDay = calendarFeature.selectedDay;
  const selectedDateLabel = new Intl.DateTimeFormat("en-SG", { weekday: "long", day: "numeric", month: "long" }).format(dateFromKey(calendarFeature.selectedDate));
  const diaryDone = selectedDiaryDay?.routineCompleted ?? 0;
  const diaryTotal = selectedDiaryDay?.routineTotal ?? 5;

  const renderToday = () => <>
    <section className="greeting-row"><div><p className="eyebrow date-label">{selectedDateLabel.toUpperCase()}</p><h1>Hello, {profileName} <span aria-hidden="true">✦</span></h1></div><button className="avatar" onClick={() => setActiveTab("You")} aria-label="Open profile">{profileImage ? <Image src={profileImage} alt="" width={43} height={43} unoptimized /> : profileName.charAt(0).toUpperCase()}</button></section>
    <section className="quick-actions" aria-label="Quick actions"><button onClick={() => setOverlay("scan")}><span><ScanBarcode aria-hidden="true" /></span><strong>Barcode<br />scan</strong></button><button onClick={() => selectedDiaryDay && setOverlay("checkin")} disabled={!selectedDiaryDay}><span><SmilePlus aria-hidden="true" /></span><strong>Log skin<br />& mood</strong></button><button onClick={openAdd}><span><PackagePlus aria-hidden="true" /></span><strong>Add<br />product</strong></button></section>
    <div className="calendar-label"><span className="card-kicker">YOUR WEEK</span><button onClick={() => setOverlay("calendar")}>View calendar <span>›</span></button></div>
    <section className="week-strip" aria-label="Week calendar">{calendarFeature.days.map((entry) => { const date = dateFromKey(entry.date); const isToday = entry.date === calendarFeature.today; return <button key={entry.date} className={`${calendarFeature.selectedDate === entry.date ? "selected" : ""} ${isToday ? "is-today" : ""}`} onClick={() => calendarFeature.selectDate(entry.date)} aria-label={`View diary for ${new Intl.DateTimeFormat("en-SG", { dateStyle: "full" }).format(date)}`}><span>{isToday ? <i className="today-marker" aria-hidden="true" /> : new Intl.DateTimeFormat("en-SG", { weekday: "narrow" }).format(date)}</span><strong>{String(date.getDate()).padStart(2, "0")}</strong></button>; })}</section>
    {selectedDiaryDay && <section className={`day-snapshot ${selectedDiaryDay.isFuture ? "future" : ""}`} aria-live="polite"><div className="snapshot-heading"><div><span className="card-kicker">{selectedDiaryDay.isFuture ? "PLANNED DAY" : "DAILY CHECK-IN"}</span><h2>{selectedDiaryDay.isFuture ? "Nothing logged yet" : selectedDiaryDay.skinStatus === "Unlogged" ? "Ready for a check-in" : `${selectedDiaryDay.skinStatus} skin · ${selectedDiaryDay.mood}`}</h2></div><span className={`skin-status ${selectedDiaryDay.skinStatus.toLowerCase()}`}>{selectedDiaryDay.isFuture ? "Upcoming" : selectedDiaryDay.skinStatus}</span></div>{selectedDiaryDay.isFuture ? <p>Come back on this day to log your routine and skin check-in.</p> : <><div className="snapshot-stats"><span><strong>{selectedDiaryDay.routineCompleted}/{selectedDiaryDay.routineTotal}</strong><small>routine steps</small></span><span><strong>{selectedDiaryDay.productsUsed.length}</strong><small>products used</small></span></div><p>{selectedDiaryDay.note}</p><div className="used-products">{selectedDiaryDay.productsUsed.map((product) => <span key={product.id}>{product.name}</span>)}</div></>}<button className="checkin-button" onClick={() => setOverlay("checkin")} disabled={selectedDiaryDay.isFuture}>{selectedDiaryDay.isFuture ? <CalendarPlus aria-hidden="true" /> : <PencilLine aria-hidden="true" />}<span>{selectedDiaryDay.isFuture ? "Available on this day" : selectedDiaryDay.skinStatus === "Unlogged" ? "Log check-in" : "Update check-in"}</span></button></section>}
    {productFeature.error && <div className="service-error" role="alert"><span>{productFeature.error.message}</span><button onClick={() => void productFeature.refresh()}>Retry</button></div>}
    <section className="health-card"><div className="health-copy"><span className="card-kicker">SHELF HEALTH</span><h2>{productFeature.loading ? "Checking your shelf…" : "Your shelf is looking good."}</h2><p>{products.filter((item) => daysUntilProductExpiry(item) < 30).length} products need a little attention this month.</p><button className="text-button" onClick={() => setActiveTab("Shelf")}>See shelf insights <span>→</span></button></div><div className="score" style={{ "--score": `${shelfScore * 3.6}deg` } as React.CSSProperties}><div><strong>{shelfScore}</strong><span>%</span><small>healthy</small></div></div></section>
    <section className="insight-card"><span className="insight-icon">✦</span><div><span className="card-kicker">{calendarFeature.selectedDate === calendarFeature.today ? "TODAY'S INSIGHT" : "DAILY INSIGHT"}</span><p>{insightFeature.daily?.body ?? "Finding this day’s note…"}</p></div><button className={insightFeature.daily?.favourite ? "favourite active" : "favourite"} aria-label={insightFeature.daily?.favourite ? "Remove insight from favourites" : "Save insight to favourites"} aria-pressed={insightFeature.daily?.favourite ?? false} onClick={() => void toggleInsight()} disabled={!insightFeature.daily}><Heart fill={insightFeature.daily?.favourite ? "currentColor" : "none"} aria-hidden="true" /></button></section>
    <section className="section-block"><div className="section-heading"><div><span className="card-kicker">{calendarFeature.selectedDate === calendarFeature.today ? "TODAY'S ROUTINE" : "ROUTINE HISTORY"}</span><h2>Morning glow</h2></div></div><button className="routine-summary" onClick={() => setActiveTab("Routine")}><span className="routine-progress" style={{ "--progress": `${(diaryDone / Math.max(diaryTotal, 1)) * 360}deg` } as React.CSSProperties}><b>{diaryDone}/{diaryTotal}</b></span><span><strong>{selectedDiaryDay?.isFuture ? "Ready when you are" : diaryDone === diaryTotal ? "Routine complete" : `${diaryTotal - diaryDone} steps left`}</strong><small>{selectedDiaryDay?.isFuture ? "No activity recorded yet" : selectedDiaryDay?.note ?? "No note for this day"}</small></span><span className="round-arrow">Open routine <span aria-hidden="true">→</span></span></button></section>
    <section className="section-block expiring-section"><div className="section-heading"><div><span className="card-kicker">KEEP AN EYE ON</span><h2>Expiring soon</h2></div><button onClick={() => setActiveTab("Shelf")}>See all</button></div><div className="product-list">{products.filter((p) => daysUntilProductExpiry(p) < 30).slice(0, 2).map((p) => <ProductCard key={p.id} product={p} compact onSelect={setSelectedProduct} />)}</div></section>
  </>;

  const renderShelf = () => {
    const filters = ["All", "Favourites", "Skincare", "Suncare", "Makeup", "Haircare", "Bodycare", "Expiring soon", "Recently added"];
    const orderedFilters = filter === "All" ? filters : [filter, ...filters.filter((item) => item !== filter)];
    let visible = [...products];
    if (filter === "Favourites") visible = visible.filter((product) => product.favourite);
    else if (filter === "Expiring soon") visible = visible.filter((product) => daysUntilProductExpiry(product) < 30);
    else if (filter === "Recently added") visible.sort((a, b) => b.addedAt.localeCompare(a.addedAt));
    else if (filter !== "All") visible = visible.filter((product) => product.category === filter);
    const query = searchQuery.trim().toLowerCase();
    if (query) visible = visible.filter((product) => `${product.name} ${product.brand} ${product.category}`.toLowerCase().includes(query));
    const showExpiringSoon = () => { setFilter("Expiring soon"); window.requestAnimationFrame(() => document.querySelector(".shelf-tools")?.scrollIntoView({ behavior: "smooth", block: "start" })); };
    const expiringCount = products.filter((product) => daysUntilProductExpiry(product) < 30).length;
    return <><section className="page-header"><div><h1>My Shelf</h1><p>{products.length} products · {expiringCount} need attention</p></div><button className="circle-button" onClick={() => setOverlay("scan")} aria-label="Scan a barcode"><ScanBarcode aria-hidden="true" /></button></section>
      <section className="shelf-overview"><div className="mini-score"><strong>{shelfScore}%</strong><span>shelf health</span><button className="score-help" onClick={() => setOverlay("help")}>How it works</button></div><div><button className="summary-expiry-button" onClick={showExpiringSoon} aria-label={`Show ${expiringCount} products expiring soon`}><span><i className="dot coral-dot" />{expiringCount} expiring soon</span><strong><span className="summary-view-label">View</span><ArrowRight aria-hidden="true" /></strong></button><span><i className="dot olive-dot" />{products.length - expiringCount} looking good</span></div></section>
      <label className="shelf-search"><Search aria-hidden="true" /><span className="sr-only">Search products</span><input value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search products or brands" /></label>
      <div className="shelf-tools"><div className="shelf-results-bar"><span aria-live="polite">{visible.length} {visible.length === 1 ? "product" : "products"}</span><div className="layout-toggle" role="group" aria-label="Inventory layout"><button className={shelfLayout === "grid" ? "active" : ""} onClick={() => setShelfLayout("grid")} aria-label="Grid layout" aria-pressed={shelfLayout === "grid"}><Grid2X2 aria-hidden="true" /></button><button className={shelfLayout === "list" ? "active" : ""} onClick={() => setShelfLayout("list")} aria-label="List layout" aria-pressed={shelfLayout === "list"}><List aria-hidden="true" /></button></div></div><div className="filter-rail"><div className="filters" ref={filterListRef}>{orderedFilters.map((item) => <button key={item} className={filter === item ? "active" : ""} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}</button>)}</div></div></div>
      {productFeature.loading ? <div className="loading-card">Loading your shelf…</div> : visible.length === 0 ? <div className="loading-card">No products match this filter.</div> : <section className={`shelf-products ${shelfLayout}`}>{visible.map((p) => <ProductCard key={p.id} product={p} layout={shelfLayout} onSelect={setSelectedProduct} onToggleFavourite={(product) => void toggleProductFavourite(product)} />)}</section>}
    </>;
  };

  const renderRoutine = () => <div className={`routine-page ${routinePeriod}`}><section className="page-header"><div><h1>{routinePeriod === "morning" ? "Morning" : "Night"} routine</h1><p>{steps.length === 0 ? `Build a ${routinePeriod} routine that works for you.` : `${routinePeriod === "morning" ? "A calm start" : "A gentle wind-down"} in ${steps.length} steps.`}</p></div><button className="routine-mode-toggle" onClick={() => setRoutinePeriod((current) => current === "morning" ? "night" : "morning")} aria-label={`Switch to ${routinePeriod === "morning" ? "night" : "morning"} routine`} title={`Switch to ${routinePeriod === "morning" ? "night" : "morning"} routine`}>{routinePeriod === "morning" ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}<span>{routinePeriod === "morning" ? "AM" : "PM"}</span></button></section>{steps.length > 0 && <section className="routine-hero"><div><span>Check-in streak</span><strong>{calendarFeature.streak} {calendarFeature.streak === 1 ? "day" : "days"}</strong><p>{calendarFeature.streak ? "Built from your saved diary check-ins." : "Log today’s check-in to start a streak."}</p></div><button onClick={() => setOverlay("routine-editor")}><PencilLine aria-hidden="true" />Edit routine</button></section>}
    {routineFeature.error && <div className="service-error" role="alert"><span>{routineFeature.error.message}</span><button onClick={() => void routineFeature.refresh()}>Retry</button></div>}
    {steps.length === 0 ? <section className="routine-empty"><span className="routine-empty-icon">{routinePeriod === "morning" ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}</span><h2>Your {routinePeriod} routine is empty</h2><p>Add your own steps, or begin with a copy of your {routinePeriod === "morning" ? "night" : "morning"} routine.</p><button className="primary-button" onClick={() => setOverlay("routine-editor")}><Plus aria-hidden="true" />Create {routinePeriod} routine</button>{otherRoutine.steps.length > 0 && <button className="copy-routine-button" onClick={() => void copyOtherRoutine()}><Copy aria-hidden="true" />Use {routinePeriod === "morning" ? "night" : "morning"} routine</button>}</section> : <section className="routine-list">{steps.map((step, index) => <button key={step.id} className={step.complete ? "done" : ""} aria-label={`${step.complete ? "Mark incomplete" : "Mark done"}: ${step.name}`} aria-pressed={step.complete} onClick={() => void routineFeature.toggle(step.id)}><span className="check" aria-hidden="true">{step.complete ? "✓" : index + 1}</span><span><strong>{step.name}</strong><small>{step.instruction}</small></span><span className="step-time">{step.complete ? "Done" : "Mark done"}</span></button>)}</section>}{steps.length > 0 && doneCount === steps.length && <button className="primary-button wide" onClick={() => flash(`${routinePeriod === "morning" ? "Morning" : "Night"} routine logged`)}>Log complete routine</button>}</div>;

  const renderProfile = () => <><section className="profile-hero"><div className="profile-header"><div className="profile-avatar">{profileImage ? <Image src={profileImage} alt={`${profileName}'s profile`} width={72} height={72} unoptimized /> : profileName.charAt(0).toUpperCase()}<button className="profile-edit-button" onClick={() => setOverlay("profile-editor")} aria-label="Edit profile name and picture"><PencilLine aria-hidden="true" /></button></div><h1>{profileName}&apos;s skin diary</h1><p>{skinType}{skinGoals.length > 0 ? ` · ${skinGoals.slice(0, 2).join(" · ").toLowerCase()}` : ""}</p></div><section className="profile-stats"><div><strong>{calendarFeature.streak}</strong><span>day streak</span></div><div><strong>{products.length}</strong><span>products</span></div><div><strong>{shelfScore}%</strong><span>shelf health</span></div></section></section>
    <div className="profile-section-label"><span>YOUR NOTEBOOK</span><small>{insightFeature.favourites.length} saved</small></div><button className="notebook-entry" onClick={() => setOverlay("notebook")}><span className="notebook-entry-icon"><BookHeart aria-hidden="true" /></span><span><strong>Saved insights</strong><small>{insightFeature.favourites.length === 0 ? "Keep the care notes you want to revisit" : `${insightFeature.favourites.length} saved ${insightFeature.favourites.length === 1 ? "note" : "notes"}`}</small></span><span className="notebook-entry-arrow"><ArrowRight aria-hidden="true" /></span></button>
    <div className="profile-section-label settings-label"><span>ACCOUNT</span></div><AccountAccessCard auth={authSession.auth} user={authSession.user} loading={authSession.loading} configured={authSession.configured} />
    <div className="profile-section-label settings-label"><span>SETTINGS</span></div><section className="menu-list settings-menu"><button onClick={() => setOverlay("account")}><span className="menu-icon"><HardDrive aria-hidden="true" /></span><span className="menu-copy">Data & backup <small className="account-mode-label">Browser only</small></span><span>›</span></button><button onClick={() => setOverlay("notifications")}><span className="menu-icon"><Bell aria-hidden="true" /></span><span className="menu-copy">Push reminders</span><span>›</span></button><button onClick={() => setOverlay("skin-profile")}><span className="menu-icon"><ShieldCheck aria-hidden="true" /></span><span className="menu-copy">Skin profile</span><span>›</span></button><button onClick={() => setOverlay("help")}><span className="menu-icon"><CircleHelp aria-hidden="true" /></span><span className="menu-copy">Help & about</span><span>›</span></button></section>
    <div className="care-note"><p><strong>A kinder beauty shelf.</strong><br />ShelfCare helps you use what you own and waste a little less.</p></div></>;

  if (!hydrated) return <main className="app-shell"><div className="phone-app"><div className="app-startup" role="status" aria-live="polite"><strong>ShelfCare</strong><span>Opening your shelf…</span></div></div></main>;

  return <main className="app-shell"><div className="phone-app"><div className={`mobile-content${sheetOpen ? " sheet-open" : ""}`} inert={sheetOpen} aria-hidden={sheetOpen || undefined}>{activeTab === "Today" && renderToday()}{activeTab === "Shelf" && renderShelf()}{activeTab === "Routine" && renderRoutine()}{activeTab === "You" && renderProfile()}</div>
    <nav className="bottom-nav" aria-label="Primary navigation" inert={sheetOpen} aria-hidden={sheetOpen || undefined}>{tabs.map((tab) => <button key={tab.name} className={`${activeTab === tab.name ? "active" : ""} ${tab.name === "Add" ? "add-nav" : ""}`} aria-label={tab.name === "Add" ? "Add product" : undefined} aria-current={activeTab === tab.name ? "page" : undefined} onClick={() => tab.name === "Add" ? openAdd() : setActiveTab(tab.name)}><span aria-hidden="true">{tab.icon}</span>{tab.name !== "Add" && <small>{tab.name}</small>}</button>)}</nav>
    {notice && <div className="toast" role="status">✓ {notice}</div>}
    {overlay === "add-choice" && <AddProductChoiceSheet onClose={() => setOverlay(null)} onScan={() => setOverlay("scan")} onManual={() => setOverlay("add")} />}
    {overlay === "add" && <ProductSheet prefill={prefill} onClose={() => setOverlay(null)} onAdd={addProduct} onScan={() => setOverlay("scan")} />}
    {overlay === "scan" && <ScannerSheet scanning={barcodeFeature.scanning} message={barcodeFeature.message} onClose={() => setOverlay(null)} onLookup={lookupBarcode} />}
    {overlay === "notebook" && <InsightNotebookSheet insights={insightFeature.favourites} onClose={() => setOverlay(null)} onRemove={(id) => void insightFeature.removeFavourite(id)} />}
    {overlay === "checkin" && selectedDiaryDay && <CheckInSheet day={selectedDiaryDay} products={products} routineCompleted={morningRoutine.doneCount} routineTotal={morningRoutine.steps.length || 1} onClose={() => setOverlay(null)} onSave={saveCheckIn} />}
    {overlay === "calendar" && <MonthCalendarSheet selectedDate={calendarFeature.selectedDate} loggedDates={calendarFeature.loggedDates} onClose={() => setOverlay(null)} onSelect={(date) => { calendarFeature.selectDate(date); setOverlay(null); }} />}
    {overlay === "routine-editor" && <RoutineEditorSheet period={routinePeriod} steps={steps} onClose={() => setOverlay(null)} onSave={saveRoutine} />}
    {overlay === "profile-editor" && <ProfileEditorSheet name={profileName} imageUrl={profileImage} onClose={() => setOverlay(null)} onSave={saveProfile} />}
    {overlay === "skin-profile" && <SkinProfileSheet initialSkin={skinType} initialGoals={skinGoals} onClose={() => setOverlay(null)} onSave={saveSkinProfile} />}
    {overlay === "help" && <HelpSheet onClose={() => setOverlay(null)} />}
    {overlay === "notifications" && <NotificationSettingsSheet products={products} morningAvailable={morningRoutine.steps.length > 0} nightAvailable={nightRoutine.steps.length > 0} onClose={() => setOverlay(null)} onNotice={flash} />}
    {overlay === "account" && <AccountSheet onClose={() => setOverlay(null)} onExport={async () => { const count = await exportShelfCareData(); flash(`Backup downloaded with ${count} saved ${count === 1 ? "section" : "sections"}`); }} />}
    {selectedProduct && <ProductDetailsSheet product={selectedProduct} ingredients={services.ingredients} onClose={() => setSelectedProduct(null)} onNotice={flash} onUpdate={updateProduct} />}
  </div></main>;
}
