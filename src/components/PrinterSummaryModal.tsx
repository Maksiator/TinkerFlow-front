import { useState, useEffect } from 'react';
import {
	XLg,
	PrinterFill,
	CalendarRange,
	CheckCircleFill,
	ExclamationTriangleFill,
	BoxSeam,
	PeopleFill,
	ClipboardCheck,
	ChevronDown,
	ChevronUp,
	ArrowClockwise,
	BarChartFill,
	Grid3x3GapFill,
	ListTask,
	BuildingFill,
} from 'react-bootstrap-icons';
import { printBatchService, type PrinterSummaryResponse, PrintJobsStates } from '../api/printBatchService';
import { userService, type User, UserRole } from '../api/userService';
import { authService } from '../api/authService';
import toast from 'react-hot-toast';

interface PrinterSummaryModalProps {
	isOpen: boolean;
	onClose: () => void;
}

export function PrinterSummaryModal({ isOpen, onClose }: PrinterSummaryModalProps) {
	const currentUser = authService.getCurrentUser();
	const isAdminOrCoordinator = currentUser?.role === UserRole.Admin || currentUser?.role === UserRole.Coordinator;

	// Helpery do obliczania domyślnych dat
	const getMonthRange = (offsetMonths: number = 0) => {
		const now = new Date();
		const year = now.getFullYear();
		const month = now.getMonth() + offsetMonths;
		const start = new Date(year, month, 1);
		const end = new Date(year, month + 1, 0);
		return {
			start: start.toISOString().split('T')[0],
			end: end.toISOString().split('T')[0],
		};
	};

	const getWeekRange = () => {
		const now = new Date();
		const day = now.getDay();
		const diffToMonday = now.getDate() - day + (day === 0 ? -6 : 1);
		const monday = new Date(now.setDate(diffToMonday));
		const sunday = new Date(monday);
		sunday.setDate(monday.getDate() + 6);
		return {
			start: monday.toISOString().split('T')[0],
			end: sunday.toISOString().split('T')[0],
		};
	};

	const getLast30DaysRange = () => {
		const end = new Date();
		const start = new Date();
		start.setDate(end.getDate() - 30);
		return {
			start: start.toISOString().split('T')[0],
			end: end.toISOString().split('T')[0],
		};
	};

	// Domyślnie bieżący miesiąc
	const defaultMonth = getMonthRange(0);
	const [fromDate, setFromDate] = useState<string>(defaultMonth.start);
	const [toDate, setToDate] = useState<string>(defaultMonth.end);
	const [selectedPrinterId, setSelectedPrinterId] = useState<string>('');
	const [dateField, setDateField] = useState<'lessonDate' | 'createdAt'>('lessonDate');

	// Lista drukarzy do wyboru dla Admina / Koordynatora
	const [printersList, setPrintersList] = useState<User[]>([]);
	const [isPrintersLoading, setIsPrintersLoading] = useState(false);

	// Stan raportu
	const [summaryData, setSummaryData] = useState<PrinterSummaryResponse | null>(null);
	const [isLoading, setIsLoading] = useState(false);
	const [expandedGroupIds, setExpandedGroupIds] = useState<string[]>([]);
	const [activeView, setActiveView] = useState<'matrix' | 'groups'>(() => {
		const saved = localStorage.getItem('tinkerflow_summary_view');
		if (saved === 'matrix' || saved === 'groups') return saved;
		return isAdminOrCoordinator ? 'matrix' : 'groups';
	});

	const handleViewChange = (view: 'matrix' | 'groups') => {
		setActiveView(view);
		localStorage.setItem('tinkerflow_summary_view', view);
	};

	// Pobieranie listy drukarzy (dla Admina/Koordynatora)
	useEffect(() => {
		if (isOpen && isAdminOrCoordinator) {
			setIsPrintersLoading(true);
			userService
				.getAll(undefined, 1, 100)
				.then((res) => {
					// Filtrujemy tylko tych, którzy są drukarzami lub mogą działać jako drukarz
					const printers = res.items.filter(
						(u) => u.role === UserRole.Printer || u.role === UserRole.Admin || u.canActAsPrinter
					);
					setPrintersList(printers);
				})
				.catch((err) => {
					console.error('Błąd pobierania drukarzy:', err);
				})
				.finally(() => {
					setIsPrintersLoading(false);
				});
		}
	}, [isOpen, isAdminOrCoordinator]);

	// Pobieranie raportu
	const fetchSummary = async () => {
		setIsLoading(true);
		try {
			const data = await printBatchService.getPrinterSummary({
				fromDate: fromDate || undefined,
				toDate: toDate || undefined,
				printerId: selectedPrinterId || undefined,
				dateField,
			});
			setSummaryData(data);
		} catch (err) {
			console.error(err);
			toast.error('Błąd podczas pobierania podsumowania.');
		} finally {
			setIsLoading(false);
		}
	};

	useEffect(() => {
		if (isOpen) {
			fetchSummary();
		}
	}, [isOpen, fromDate, toDate, selectedPrinterId, dateField]);

	if (!isOpen) return null;

	const handleApplyPreset = (preset: 'thisMonth' | 'prevMonth' | 'thisWeek' | 'last30') => {
		if (preset === 'thisMonth') {
			const r = getMonthRange(0);
			setFromDate(r.start);
			setToDate(r.end);
		} else if (preset === 'prevMonth') {
			const r = getMonthRange(-1);
			setFromDate(r.start);
			setToDate(r.end);
		} else if (preset === 'thisWeek') {
			const r = getWeekRange();
			setFromDate(r.start);
			setToDate(r.end);
		} else if (preset === 'last30') {
			const r = getLast30DaysRange();
			setFromDate(r.start);
			setToDate(r.end);
		}
	};

	const toggleGroupExpand = (groupId: string) => {
		setExpandedGroupIds((prev) =>
			prev.includes(groupId) ? prev.filter((id) => id !== groupId) : [...prev, groupId]
		);
	};

	const handleCopySummary = () => {
		if (!summaryData) return;

		let printerText = 'Wszyscy drukarze (łącznie z Biurem)';
		if (selectedPrinterId === 'office') {
			printerText = 'Biuro';
		} else if (selectedPrinterId) {
			const found = printersList.find((p) => p.id === selectedPrinterId);
			if (found) printerText = `${found.firstName} ${found.lastName}`;
		} else if (currentUser?.role === UserRole.Printer) {
			printerText = `${currentUser.firstName} ${currentUser.lastName}`;
		}

		const lines = [
			`📊 *Podsumowanie wydruków TinkerFlow*`,
			`📅 Okres: ${fromDate} do ${toDate}`,
			`🖨️ Drukarz: ${printerText}`,
			`----------------------------------`,
			`🚀 Wydrukowane modele: ${summaryData.totalModelsPrinted} szt.`,
			`📦 Zrealizowane paczki: ${summaryData.totalBatchesCompleted}`,
			`👥 Liczba grup: ${summaryData.totalGroups}`,
			summaryData.totalModelsFailed > 0 ? `⚠️ Błędy druku: ${summaryData.totalModelsFailed} szt.` : '',
			`----------------------------------`,
			`Podział na grupy:`,
			...summaryData.groupsSummary.map(
				(g) => `• ${g.groupName}: ${g.modelsPrintedCount} modeli (${g.batchesCount} paczek)`
			),
		].filter(Boolean);

		navigator.clipboard.writeText(lines.join('\n'));
		toast.success('Skopiowano podsumowanie do schowka!');
	};

	const handleCopyMatrixToSpreadsheet = () => {
		if (!summaryData?.matrix || summaryData.matrix.branches.length === 0) return;

		const { printers, branches, grandTotalPrinted } = summaryData.matrix;
		const header = ['Oddział', ...printers.map((p) => p.name), 'RAZEM'].join('\t');
		const rows = branches.map((b) =>
			[
				b.branchName,
				...printers.map((p) => String(b.countsByPrinter[p.key] ?? 0)),
				String(b.totalPrinted),
			].join('\t')
		);
		const footer = [
			'RAZEM',
			...printers.map((p) => String(p.totalPrinted)),
			String(grandTotalPrinted),
		].join('\t');

		navigator.clipboard.writeText([header, ...rows, footer].join('\n'));
		toast.success('Skopiowano tabelę! Możesz wkleić (Ctrl+V) bezpośrednio do Excela lub Arkuszy Google.');
	};

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-6 backdrop-blur-sm animate-in fade-in duration-200">
			<div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl border border-slate-100">
				{/* NAGŁÓWEK */}
				<div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-6 py-4">
					<div className="flex items-center gap-3">
						<div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-100 text-purple-700">
							<BarChartFill size={20} />
						</div>
						<div>
							<h2 className="text-xl font-extrabold text-slate-800">Rozliczenie pracy drukarza</h2>
							<p className="text-xs text-slate-500">
								Zestawienie liczby wydrukowanych modeli w wybranym przedziale czasowym.
							</p>
						</div>
					</div>

					<button
						onClick={onClose}
						className="cursor-pointer rounded-lg p-2 text-slate-400 hover:bg-slate-200 hover:text-slate-600 transition-colors"
						title="Zamknij"
					>
						<XLg size={18} />
					</button>
				</div>

				{/* TREŚĆ MODALU */}
				<div className="flex-1 overflow-y-auto p-6 space-y-6">
					{/* PANEL FILTRÓW I ZAKRESU */}
					<div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
						{/* SZYBKIE SKRÓTY */}
						<div className="flex flex-wrap items-center gap-2">
							<span className="text-xs font-bold text-slate-500 mr-1 flex items-center gap-1">
								<CalendarRange size={13} /> Szybki zakres:
							</span>
							<button
								type="button"
								onClick={() => handleApplyPreset('thisMonth')}
								className="cursor-pointer rounded-lg bg-white border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-purple-50 hover:text-purple-700 hover:border-purple-200 transition-colors shadow-xs"
							>
								Ten miesiąc
							</button>
							<button
								type="button"
								onClick={() => handleApplyPreset('prevMonth')}
								className="cursor-pointer rounded-lg bg-white border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-purple-50 hover:text-purple-700 hover:border-purple-200 transition-colors shadow-xs"
							>
								Poprzedni miesiąc
							</button>
							<button
								type="button"
								onClick={() => handleApplyPreset('thisWeek')}
								className="cursor-pointer rounded-lg bg-white border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-purple-50 hover:text-purple-700 hover:border-purple-200 transition-colors shadow-xs"
							>
								Ten tydzień
							</button>
							<button
								type="button"
								onClick={() => handleApplyPreset('last30')}
								className="cursor-pointer rounded-lg bg-white border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-purple-50 hover:text-purple-700 hover:border-purple-200 transition-colors shadow-xs"
							>
								Ostatnie 30 dni
							</button>
						</div>

						{/* FORMULARZ DAT I DRUKARZA */}
						<div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 pt-1">
							<div>
								<label className="block text-xs font-bold text-slate-600 mb-1">Od daty</label>
								<input
									type="date"
									value={fromDate}
									onChange={(e) => setFromDate(e.target.value)}
									className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 shadow-xs"
								/>
							</div>

							<div>
								<label className="block text-xs font-bold text-slate-600 mb-1">Do daty</label>
								<input
									type="date"
									value={toDate}
									onChange={(e) => setToDate(e.target.value)}
									className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 shadow-xs"
								/>
							</div>

							{isAdminOrCoordinator && (
								<div>
									<label className="block text-xs font-bold text-slate-600 mb-1">Drukarz</label>
									<select
										value={selectedPrinterId}
										onChange={(e) => setSelectedPrinterId(e.target.value)}
										disabled={isPrintersLoading}
										className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 shadow-xs"
									>
										<option value="">Wszyscy drukarze</option>
										<option value="office">🏢 Biuro (paczki Biura)</option>
										{printersList.map((p) => (
											<option key={p.id} value={p.id}>
												{p.firstName} {p.lastName}
											</option>
										))}
									</select>
								</div>
							)}

							<div>
								<label className="block text-xs font-bold text-slate-600 mb-1">Filtruj wg daty</label>
								<select
									value={dateField}
									onChange={(e) => setDateField(e.target.value as any)}
									className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 shadow-xs"
								>
									<option value="lessonDate">Data zajęć (zalecane)</option>
									<option value="createdAt">Data zgłoszenia paczki</option>
								</select>
							</div>
						</div>
					</div>

					{/* KAFELKI Z WYNIKAMI (KPIS) */}
					{isLoading ? (
						<div className="py-12 flex flex-col items-center justify-center gap-3 text-purple-600">
							<ArrowClockwise className="animate-spin" size={28} />
							<p className="text-sm font-bold text-slate-500">Przeliczanie wydruków z bazy...</p>
						</div>
					) : summaryData ? (
						<>
							<div className="grid grid-cols-2 md:grid-cols-4 gap-4">
								{/* GŁÓWNY WYNIK: WYDRUKOWANE MODELE */}
								<div className="rounded-2xl border-2 border-purple-500 bg-gradient-to-br from-purple-600 to-indigo-700 p-5 text-white shadow-lg shadow-purple-500/10 col-span-2 sm:col-span-1">
									<div className="flex items-center justify-between">
										<span className="text-xs font-bold uppercase tracking-wider text-purple-200">
											Wydrukowane modele
										</span>
										<PrinterFill className="text-purple-200" size={20} />
									</div>
									<div className="mt-2 text-4xl font-black tracking-tight">
										{summaryData.totalModelsPrinted}
										<span className="ml-1 text-sm font-normal text-purple-200">szt.</span>
									</div>
									<p className="mt-1 text-[11px] text-purple-200">
										Fizycznie wydrukowane modele 3D
									</p>
								</div>

								{/* ZREALIZOWANE PACZKI */}
								<div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
									<div className="flex items-center justify-between">
										<span className="text-xs font-bold uppercase tracking-wider text-slate-400">
											Zrealizowane paczki
										</span>
										<BoxSeam className="text-blue-500" size={20} />
									</div>
									<div className="mt-2 text-3xl font-extrabold text-slate-800">
										{summaryData.totalBatchesCompleted}
									</div>
									<p className="mt-1 text-[11px] text-slate-400">Gotowe lub odebrane</p>
								</div>

								{/* OBSŁUŻONE GRUPY */}
								<div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
									<div className="flex items-center justify-between">
										<span className="text-xs font-bold uppercase tracking-wider text-slate-400">
											Obsłużone grupy
										</span>
										<PeopleFill className="text-emerald-500" size={20} />
									</div>
									<div className="mt-2 text-3xl font-extrabold text-slate-800">
										{summaryData.totalGroups}
									</div>
									<p className="mt-1 text-[11px] text-slate-400">Z przypisanymi wydrukami</p>
								</div>

								{/* BŁĘDY DRUKU */}
								<div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
									<div className="flex items-center justify-between">
										<span className="text-xs font-bold uppercase tracking-wider text-slate-400">
											Błędy druku
										</span>
										<ExclamationTriangleFill
											className={summaryData.totalModelsFailed > 0 ? 'text-amber-500' : 'text-slate-300'}
											size={20}
										/>
									</div>
									<div
										className={`mt-2 text-3xl font-extrabold ${
											summaryData.totalModelsFailed > 0 ? 'text-amber-600' : 'text-slate-800'
										}`}
									>
										{summaryData.totalModelsFailed}
										<span className="ml-1 text-sm font-normal text-slate-400">szt.</span>
									</div>
									<p className="mt-1 text-[11px] text-slate-400">Oznaczone jako nieudane</p>
								</div>
							</div>

							{/* PRZEŁĄCZNIK WIDOKU: MACIERZ (ODDZIAŁY x DRUKARZE) VS GRUPY */}
							<div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
								<div className="flex items-center rounded-xl bg-slate-100 p-1 border border-slate-200">
									<button
										type="button"
										onClick={() => handleViewChange('matrix')}
										className={`flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition-all ${
											activeView === 'matrix'
												? 'bg-white text-purple-700 shadow-sm'
												: 'text-slate-600 hover:text-slate-900'
										}`}
									>
										<Grid3x3GapFill size={13} />
										<span>Macierz: Oddziały × Drukarze</span>
									</button>
									<button
										type="button"
										onClick={() => handleViewChange('groups')}
										className={`flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition-all ${
											activeView === 'groups'
												? 'bg-white text-purple-700 shadow-sm'
												: 'text-slate-600 hover:text-slate-900'
										}`}
									>
										<ListTask size={15} />
										<span>Rozbicie na grupy ({summaryData.groupsSummary.length})</span>
									</button>
								</div>

								{activeView === 'matrix' && isAdminOrCoordinator && selectedPrinterId && (
									<button
										type="button"
										onClick={() => setSelectedPrinterId('')}
										className="cursor-pointer rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100 transition-colors"
									>
										Aktywny filtr 1 drukarza — kliknij, aby pokazać wszystkich
									</button>
								)}
							</div>

							{activeView === 'matrix' ? (
								/* WIDOK 1: MACIERZ KRZYŻOWA (ODDZIAŁY × DRUKARZE) */
								<div className="space-y-3">
									<div className="flex flex-wrap items-center justify-between gap-2">
										<div>
											<h3 className="text-sm font-extrabold text-slate-800">
												Macierz wydruków: Oddziały × Drukarze
											</h3>
											<p className="text-xs text-slate-500">
												Liczba faktycznie wydrukowanych modeli (szt.) oraz udział procentowy oddziału w pracy danego drukarza.
											</p>
										</div>

										{summaryData.matrix && summaryData.matrix.branches.length > 0 && (
											<button
												type="button"
												onClick={handleCopyMatrixToSpreadsheet}
												className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-purple-200 bg-purple-50 px-3 py-1.5 text-xs font-bold text-purple-700 hover:bg-purple-100 transition-colors shadow-xs"
											>
												<ClipboardCheck size={14} />
												<span>Kopiuj tabelę (Excel / Sheets)</span>
											</button>
										)}
									</div>

									{!summaryData.matrix || summaryData.matrix.branches.length === 0 ? (
										<div className="rounded-xl border border-slate-200 bg-slate-50 p-8 text-center text-slate-500">
											Brak zrealizowanych wydruków w wybranym przedziale czasowym.
										</div>
									) : (
										(() => {
											const matrix = summaryData.matrix;
											const branchesCountPerPrinter: Record<string, number> = {};
											matrix.printers.forEach((p) => {
												branchesCountPerPrinter[p.key] = matrix.branches.filter(
													(b) => (b.countsByPrinter[p.key] ?? 0) > 0
												).length;
											});

											return (
												<div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
													<table className="w-full border-collapse text-left text-xs">
														<thead>
															<tr className="border-b border-slate-200 bg-slate-50/90">
																<th className="sticky left-0 z-10 bg-slate-50 px-4 py-3 font-extrabold uppercase tracking-wider text-slate-600 border-r border-slate-200 min-w-[180px]">
																	Oddział \ Drukarz
																</th>
																{matrix.printers.map((printer) => {
																	const multiBranch = (branchesCountPerPrinter[printer.key] ?? 0) > 1;
																	return (
																		<th
																			key={printer.key}
																			className={`px-3.5 py-3 text-center font-extrabold whitespace-nowrap min-w-[115px] ${
																				printer.isOffice
																					? 'bg-indigo-50/70 text-indigo-800'
																					: multiBranch
																					? 'bg-purple-50/60 text-purple-900'
																					: 'text-slate-700'
																			}`}
																		>
																			<div className="flex flex-col items-center gap-0.5">
																				<span className="flex items-center gap-1">
																					{printer.isOffice ? (
																						<BuildingFill size={12} className="text-indigo-600" />
																					) : (
																						<PrinterFill size={11} className="text-purple-500" />
																					)}
																					<span>{printer.name}</span>
																				</span>
																				{multiBranch && (
																					<span className="rounded-full bg-purple-100 px-1.5 py-0.2 text-[10px] font-bold text-purple-700">
																						{branchesCountPerPrinter[printer.key]}{' '}
																						{branchesCountPerPrinter[printer.key] < 5 ? 'oddziały' : 'oddziałów'}
																					</span>
																				)}
																			</div>
																		</th>
																	);
																})}
																<th className="sticky right-0 z-10 bg-slate-100 px-4 py-3 text-right font-extrabold uppercase tracking-wider text-slate-800 border-l border-slate-200 whitespace-nowrap">
																	Suma oddziału
																</th>
															</tr>
														</thead>
														<tbody className="divide-y divide-slate-100">
															{matrix.branches.map((branch) => (
																<tr key={branch.branchId} className="hover:bg-slate-50/70 transition-colors">
																	<td className="sticky left-0 z-10 bg-white px-4 py-3 font-bold text-slate-800 border-r border-slate-200 whitespace-nowrap">
																		{branch.branchName}
																	</td>
																	{matrix.printers.map((printer) => {
																		const count = branch.countsByPrinter[printer.key] ?? 0;
																		const pct =
																			printer.totalPrinted > 0 && count > 0
																				? Math.round((count / printer.totalPrinted) * 100)
																				: 0;
																		const multiBranch = (branchesCountPerPrinter[printer.key] ?? 0) > 1;

																		return (
																			<td
																				key={printer.key}
																				className={`px-3.5 py-3 text-center whitespace-nowrap ${
																					printer.isOffice
																						? 'bg-indigo-50/20'
																						: multiBranch && count > 0
																						? 'bg-purple-50/30'
																						: ''
																				}`}
																			>
																				{count === 0 ? (
																					<span className="text-slate-300 select-none">—</span>
																				) : (
																					<div className="flex flex-col items-center leading-tight">
																						<span
																							className={`text-sm font-black ${
																								printer.isOffice
																									? 'text-indigo-700'
																									: 'text-slate-800'
																							}`}
																						>
																							{count}
																						</span>
																						{multiBranch && (
																							<span
																								className="mt-0.5 text-[10px] font-bold text-purple-600"
																								title={`${pct}% wszystkich wydruków drukarza ${printer.name} w tym okresie`}
																							>
																								{pct}%
																							</span>
																						)}
																					</div>
																				)}
																			</td>
																		);
																	})}
																	<td className="sticky right-0 z-10 bg-slate-50/95 px-4 py-3 text-right font-black text-slate-900 border-l border-slate-200 whitespace-nowrap text-sm">
																		{branch.totalPrinted}
																	</td>
																</tr>
															))}
														</tbody>
														<tfoot>
															<tr className="border-t-2 border-slate-200 bg-slate-50 font-extrabold">
																<td className="sticky left-0 z-10 bg-slate-50 px-4 py-3 text-slate-800 uppercase tracking-wider border-r border-slate-200">
																	Suma drukarza
																</td>
																{matrix.printers.map((printer) => (
																	<td
																		key={printer.key}
																		className={`px-3.5 py-3 text-center text-sm font-black whitespace-nowrap ${
																			printer.isOffice
																				? 'bg-indigo-50/60 text-indigo-800'
																				: 'text-purple-700'
																		}`}
																	>
																		{printer.totalPrinted}
																	</td>
																))}
																<td className="sticky right-0 z-10 bg-purple-600 px-4 py-3 text-right text-sm font-black text-white border-l border-purple-700 whitespace-nowrap">
																	{matrix.grandTotalPrinted} szt.
																</td>
															</tr>
														</tfoot>
													</table>
												</div>
											);
										})()
									)}
								</div>
							) : (
								/* WIDOK 2: TABELA PODZIAŁU NA GRUPY */
								<div className="space-y-3">
									<div className="flex items-center justify-between">
										<h3 className="text-sm font-extrabold text-slate-800">
											Rozbicie szczegółowe według grup ({summaryData.groupsSummary.length})
										</h3>
										<span className="text-xs text-slate-400">
											Kliknij wiersz grupy, aby zobaczyć szczegóły paczek i uczniów
										</span>
									</div>

								{summaryData.groupsSummary.length === 0 ? (
									<div className="rounded-xl border border-slate-200 bg-slate-50 p-8 text-center text-slate-500">
										Brak wydruków w wybranym przedziale czasowym.
									</div>
								) : (
									<div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
										{summaryData.groupsSummary.map((group) => {
											const isExpanded = expandedGroupIds.includes(group.groupId);
											return (
												<div key={group.groupId} className="transition-colors hover:bg-slate-50/50">
													<div
														onClick={() => toggleGroupExpand(group.groupId)}
														className="flex cursor-pointer items-center justify-between p-4"
													>
														<div className="flex items-center gap-3">
															<div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-50 text-purple-700">
																<PeopleFill size={16} />
															</div>
															<div>
																<div className="flex items-center gap-2">
																	<span className="font-bold text-slate-800">{group.groupName}</span>
																	{group.branchName && (
																		<span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
																			{group.branchName}
																		</span>
																	)}
																</div>
																{group.assignedPrinterName && isAdminOrCoordinator && (
																	<span className="text-xs text-slate-400">
																		Drukarz: {group.assignedPrinterName}
																	</span>
																)}
															</div>
														</div>

														<div className="flex items-center gap-4">
															<div className="text-right">
																<div className="text-base font-black text-purple-700">
																	{group.modelsPrintedCount} modeli
																</div>
																<div className="text-xs text-slate-400">
																	{group.batchesCount} {group.batchesCount === 1 ? 'paczka' : 'paczki'}
																	{group.modelsFailedCount > 0 && (
																		<span className="ml-1 text-red-500">
																			({group.modelsFailedCount} błędów)
																		</span>
																	)}
																</div>
															</div>
															<div className="text-slate-400">
																{isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
															</div>
														</div>
													</div>

													{/* ROZWINIĘTE SZCZEGÓŁY PACZEK I MODELI */}
													{isExpanded && (
														<div className="border-t border-slate-100 bg-slate-50/70 p-4 space-y-3 animate-in fade-in duration-150">
															{group.batches.map((b) => (
																<div
																	key={b.batchId}
																	className="rounded-lg border border-slate-200 bg-white p-3 space-y-2 shadow-xs"
																>
																	<div className="flex items-center justify-between text-xs border-b border-slate-100 pb-2">
																		<div className="flex flex-wrap items-center gap-2">
																			<span className="font-bold text-slate-700">
																				Zajęcia: {new Date(b.lessonDate).toLocaleDateString('pl-PL')}
																			</span>
																			<span className="text-slate-400">
																				(zgłoszono {new Date(b.createdAt).toLocaleDateString('pl-PL')})
																			</span>
																			{b.isHandledByOffice && (
																				<span className="inline-flex items-center gap-1 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 border border-indigo-200">
																					<BuildingFill size={10} /> Biuro
																				</span>
																			)}
																		</div>
																		<span className="font-extrabold text-purple-700">
																			{b.modelsPrintedCount} wydrukowanych
																		</span>
																	</div>

																	{/* LISTA MODELI W PACZCE */}
																	<div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 pt-1">
																		{b.jobs.map((job) => (
																			<div
																				key={job.jobId}
																				className={`flex items-center justify-between rounded border px-2.5 py-1.5 text-xs ${
																					job.status === PrintJobsStates.Failed
																						? 'border-red-200 bg-red-50/50 text-red-700'
																						: 'border-slate-100 bg-slate-50/80 text-slate-700'
																				}`}
																			>
																				<div className="truncate mr-2">
																					<span className="font-semibold">{job.studentName}</span>
																					<span className="block text-[11px] text-slate-400 truncate">
																						{job.projectName}
																					</span>
																				</div>
																				{job.status === PrintJobsStates.Failed ? (
																					<span className="text-[10px] font-bold text-red-600">Błąd</span>
																				) : (
																					<CheckCircleFill className="text-green-500 shrink-0" size={13} />
																				)}
																			</div>
																		))}
																	</div>
																</div>
															))}
														</div>
													)}
												</div>
											);
										})}
									</div>
								)}
								</div>
							)}
						</>
					) : null}
				</div>

				{/* STOPKA */}
				<div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/80 px-6 py-4">
					<button
						type="button"
						onClick={handleCopySummary}
						disabled={!summaryData || summaryData.totalModelsPrinted === 0}
						className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 shadow-xs transition-colors hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
					>
						<ClipboardCheck size={16} className="text-purple-600" />
						Kopiuj podsumowanie (tekst)
					</button>

					<button
						type="button"
						onClick={onClose}
						className="cursor-pointer rounded-xl bg-purple-600 px-6 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-purple-700"
					>
						Zamknij
					</button>
				</div>
			</div>
		</div>
	);
}
