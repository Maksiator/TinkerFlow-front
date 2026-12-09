import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircleFill, ExclamationCircleFill, ArrowDownCircleFill, SortNumericDown } from 'react-bootstrap-icons';
import {
	projectService,
	type Project,
	type ProjectRequest,
	ProjectSoftware,
	isProjectAdvancedTrack,
} from '../api/projectService';
import toast from 'react-hot-toast';

interface PreviewProject {
	id: string;
	name: string;
	code: string;
	sequenceOrder: number;
	isValid: boolean;
}

export function AdminProjectsBulkAdd() {
	const navigate = useNavigate();
	const [allProjects, setAllProjects] = useState<Project[]>([]);
	const [rawText, setRawText] = useState('');
	const [previewRows, setPreviewRows] = useState<PreviewProject[]>([]);
	const [isSaving, setIsSaving] = useState(false);
	const [software, setSoftware] = useState<ProjectSoftware>(ProjectSoftware.Tinkercad);
	const [isAdvanced, setIsAdvanced] = useState(false);

	const [orderMode, setOrderMode] = useState<'end' | 'custom'>('end');
	const [customStartOrder, setCustomStartOrder] = useState<number>(1);

	const effectiveIsAdvanced = software === ProjectSoftware.SolidWorks ? true : isAdvanced;

	const trackStats = useMemo(() => {
		const trackProjects = allProjects.filter((p) => isProjectAdvancedTrack(p) === effectiveIsAdvanced);
		const maxOrder = trackProjects.length > 0 ? Math.max(...trackProjects.map((p) => p.sequenceOrder)) : 0;
		return {
			count: trackProjects.length,
			maxOrder,
		};
	}, [allProjects, effectiveIsAdvanced]);

	useEffect(() => {
		projectService
			.getAll()
			.then((projects) => {
				setAllProjects(projects);
			})
			.catch((err) => {
				console.error('Błąd pobierania projektów:', err);
			});
	}, []);

	const parseTextToRows = (
		text: string,
		mode: 'end' | 'custom',
		customStart: number,
		maxOrder: number,
	): PreviewProject[] => {
		if (!text.trim()) return [];
		const baseOrder = mode === 'end' ? maxOrder + 1 : Number(customStart) || 1;
		const lines = text.split('\n').filter((l) => l.trim().length > 0);

		return lines.map((line, index) => {
			let name = '';
			let code = '';
			const trimmedLine = line.trim();
			const match = trimmedLine.match(/(c\d+\s+l\d+(?:-\d+)?)$/i);

			if (match && match.index !== undefined && match.index > 0) {
				code = match[1].toUpperCase();
				name = trimmedLine.substring(0, match.index).trim();
				name = name.replace(/[\t;,-]+$/, '').trim();
			} else {
				name = trimmedLine.replace(/[\t;,-]+$/, '').trim();
			}

			const isValid = name.length > 0;

			return {
				id: `proj-${index}`,
				name,
				code,
				sequenceOrder: baseOrder + index,
				isValid,
			};
		});
	};

	useEffect(() => {
		if (orderMode === 'end') {
			setCustomStartOrder(trackStats.maxOrder + 1);
		}
		if (rawText.trim()) {
			setPreviewRows(parseTextToRows(rawText, orderMode, customStartOrder, trackStats.maxOrder));
		}
	}, [trackStats.maxOrder, effectiveIsAdvanced]);

	const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
		const newText = e.target.value;
		setRawText(newText);
		setPreviewRows(parseTextToRows(newText, orderMode, customStartOrder, trackStats.maxOrder));
	};

	const handleOrderModeChange = (mode: 'end' | 'custom') => {
		setOrderMode(mode);
		setPreviewRows(parseTextToRows(rawText, mode, customStartOrder, trackStats.maxOrder));
	};

	const handleCustomStartChange = (val: number) => {
		const safeVal = Math.max(1, val);
		setCustomStartOrder(safeVal);
		setPreviewRows(parseTextToRows(rawText, 'custom', safeVal, trackStats.maxOrder));
	};

	const handleSubmit = async () => {
		const invalidCount = previewRows.filter((r) => !r.isValid).length;
		if (invalidCount > 0) {
			toast.error(`Masz ${invalidCount} pustych lub błędnych wierszy. Popraw format.`);
			return;
		}

		setIsSaving(true);
		try {
			const payload: ProjectRequest[] = previewRows.map((r) => ({
				name: r.name,
				code: r.code,
				sequenceOrder: r.sequenceOrder,
				isPractice: false,
				isYearBoundary: false,
				software: software,
				isAdvanced: effectiveIsAdvanced,
			}));

			await projectService.createBulk(payload);
			toast.success(`Zapisano ${payload.length} projektów!`);
			navigate('/admin/projekty');
		} catch (error) {
			toast.error('Błąd podczas zapisu projektów.');
			console.error(error);
		} finally {
			setIsSaving(false);
		}
	};

	return (
		<div className="mx-auto w-full max-w-[1440px] p-4 md:p-8">
			<button
				onClick={() => navigate('/admin/projekty')}
				className="mb-6 flex cursor-pointer items-center gap-2 text-sm font-bold text-slate-500 transition-colors hover:text-blue-600"
			>
				<ArrowLeft /> Powrót do listy projektów
			</button>

			<div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
				<h1 className="mb-2 text-2xl font-bold text-slate-800">Masowy Import Projektów</h1>
				<p className="mb-6 text-slate-500">
					Wklej listę projektów (jeden w wierszu). Kod projektu na końcu wiersza jest <strong>opcjonalny</strong>.
					<br />
					Przykłady: <strong>Nazwa Projektu C1 L2</strong>, <strong>Nazwa C1 L2-3</strong> albo sama{' '}
					<strong>Nazwa Projektu</strong> (bez kodu).
				</p>

				{/* Opcje oprogramowania i listy */}
				<div className="mb-6 grid grid-cols-1 md:grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
					<div>
						<label className="mb-1 block text-sm font-bold text-slate-700">Oprogramowanie dla importowanych</label>
						<select
							value={software}
							onChange={(e) => {
								const sw = parseInt(e.target.value, 10) as ProjectSoftware;
								setSoftware(sw);
								if (sw === ProjectSoftware.SolidWorks) {
									setIsAdvanced(true);
								}
							}}
							className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm font-medium outline-none focus:border-blue-500"
						>
							<option value={ProjectSoftware.Tinkercad}>Tinkercad</option>
							<option value={ProjectSoftware.SolidWorks}>SolidWorks</option>
						</select>
					</div>

					<div className="flex flex-col justify-center">
						<label className="flex cursor-pointer items-center gap-2 text-sm font-bold text-slate-700">
							<input
								type="checkbox"
								checked={effectiveIsAdvanced}
								disabled={software === ProjectSoftware.SolidWorks}
								onChange={(e) => setIsAdvanced(e.target.checked)}
								className="h-4 w-4 cursor-pointer rounded border-slate-300 text-purple-600 focus:ring-purple-500"
							/>
							<span>Dodaj do Listy Zaawansowanej (spoza zwykłego harmonogramu)</span>
						</label>
						<p className="mt-1 text-xs text-slate-500">
							{software === ProjectSoftware.SolidWorks
								? 'SolidWorks jest automatycznie dodawany do osobnej listy zaawansowanej.'
								: 'Lista zaawansowana ma własną numerację pozycji (1..N), niezależną od zwykłego harmonogramu.'}
						</p>
					</div>
				</div>

				{/* Numeracja i kolejność na wybranej liście */}
				<div className="mb-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
					<div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
						<div>
							<h3 className="text-sm font-bold text-slate-800">
								Pozycja na liście{' '}
								<span className={effectiveIsAdvanced ? 'text-purple-700' : 'text-blue-700'}>
									{effectiveIsAdvanced ? 'Zaawansowanej' : 'Zwykłej'}
								</span>
							</h3>
							<p className="text-xs text-slate-500">
								Obecnie na tej liście jest <strong>{trackStats.count}</strong> projektów (ostatnia pozycja:{' '}
								<strong>#{trackStats.maxOrder}</strong>).
							</p>
						</div>

						<div className="flex flex-wrap items-center gap-3">
							<button
								type="button"
								onClick={() => handleOrderModeChange('end')}
								className={`cursor-pointer px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
									orderMode === 'end'
										? 'bg-blue-600 text-white shadow-sm'
										: 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
								}`}
							>
								<ArrowDownCircleFill size={14} />
								Dodaj na końcu tej listy (od #{trackStats.maxOrder + 1})
							</button>

							<button
								type="button"
								onClick={() => handleOrderModeChange('custom')}
								className={`cursor-pointer px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
									orderMode === 'custom'
										? 'bg-blue-600 text-white shadow-sm'
										: 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
								}`}
							>
								<SortNumericDown size={14} />
								Własny numer startowy
							</button>

							{orderMode === 'custom' && (
								<div className="flex items-center gap-2 animate-in fade-in duration-200">
									<span className="text-xs font-semibold text-slate-600">Od numeru:</span>
									<input
										type="number"
										min="1"
										value={customStartOrder}
										onChange={(e) => handleCustomStartChange(parseInt(e.target.value) || 1)}
										className="w-24 rounded-lg border border-slate-300 bg-white p-2 text-xs font-bold outline-none focus:border-blue-500"
									/>
								</div>
							)}
						</div>
					</div>
				</div>

				<div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
					{/* LEWA: Wklejanie */}
					<div className="flex flex-col gap-4">
						<textarea
							value={rawText}
							onChange={handleTextChange}
							className="h-96 w-full rounded-lg border border-slate-300 p-4 font-mono text-sm leading-relaxed transition-all outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
							placeholder={'Zdalnie sterowany samochód wyścigowy C1 L1\nMechaniczne ramię robota\nSilnik V8 (bez kodu)'}
						/>
					</div>

					{/* PRAWA: Podgląd */}
					<div className="flex h-full flex-col">
						<div className="min-h-80 flex-1 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50">
							{previewRows.length === 0 ? (
								<div className="flex h-full items-center justify-center p-8 text-center text-sm text-slate-400">
									Brak danych do podglądu.
								</div>
							) : (
								<table className="w-full text-left text-sm">
									<thead className="sticky top-0 bg-slate-200 text-slate-600 shadow-sm">
										<tr>
											<th className="p-3 font-bold">Kolejność</th>
											<th className="p-3 font-bold">Status</th>
											<th className="p-3 font-bold">Nazwa</th>
											<th className="p-3 font-bold">Kod (opcj.)</th>
										</tr>
									</thead>
									<tbody>
										{previewRows.map((row) => (
											<tr key={row.id} className="border-b border-slate-100 bg-white hover:bg-slate-50">
												<td className="p-3">
													<div className="flex items-center gap-1">
														<span className="font-mono text-xs text-slate-400">#</span>
														<input
															type="number"
															min="1"
															value={row.sequenceOrder}
															onChange={(e) => {
																const val = parseInt(e.target.value) || 1;
																setPreviewRows((prev) =>
																	prev.map((r) => (r.id === row.id ? { ...r, sequenceOrder: val } : r)),
																);
															}}
															className="w-16 rounded border border-slate-200 px-2 py-1 text-xs font-bold font-mono outline-none focus:border-blue-500"
															title="Zmień pozycję dla tego projektu"
														/>
													</div>
												</td>
												<td className="p-3">
													{row.isValid ? (
														<CheckCircleFill className="text-green-500" title="Poprawny" />
													) : (
														<ExclamationCircleFill className="text-red-500" title="Brak nazwy projektu" />
													)}
												</td>
												<td className="p-3 font-semibold text-slate-800">
													{row.name || <span className="text-xs text-red-500">Błąd formatu</span>}
												</td>
												<td className="p-3 font-mono text-blue-600">
													{row.code || <span className="font-sans text-xs text-slate-300">—</span>}
												</td>
											</tr>
										))}
									</tbody>
								</table>
							)}
						</div>

						<div className="mt-6 flex justify-end">
							<button
								onClick={handleSubmit}
								disabled={isSaving || previewRows.length === 0 || previewRows.some((r) => !r.isValid)}
								className="cursor-pointer rounded-lg bg-orange-500 px-8 py-3 font-bold text-white shadow-md transition-colors hover:bg-orange-600 disabled:cursor-not-allowed disabled:bg-slate-400"
							>
								{isSaving ? 'Zapisywanie...' : `Zapisz ${previewRows.filter((r) => r.isValid).length} projektów`}
							</button>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
