import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
	PlusLg,
	PencilSquare,
	Trash,
	Search,
	ArrowClockwise,
	XLg,
	GripVertical,
	CloudArrowUpFill,
	EyeFill,
	ArrowDownCircleFill,
	SortNumericDown,
	Magic,
} from 'react-bootstrap-icons';
import toast from 'react-hot-toast';
import { DragDropContext, Droppable, Draggable, type DropResult } from '@hello-pangea/dnd';
import {
	projectService,
	type Project,
	ProjectSoftware,
	isProjectAdvancedTrack,
	sortProjectsByTrackAndOrder,
} from '../api/projectService';

interface UsageData {
	id: string;
	name: string;
	code: string;
	students: {
		studentId: string;
		fullName: string;
		groupName: string;
		status: number;
	}[];
}

type ProjectFilterTab = 'std' | 'adv' | 'tc_adv' | 'sw' | 'all';

export function AdminProjects() {
	const navigate = useNavigate();
	const [projects, setProjects] = useState<Project[]>([]);
	const [search, setSearch] = useState('');
	const [softwareFilter, setSoftwareFilter] = useState<ProjectFilterTab>('std');
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	const [isModalOpen, setIsModalOpen] = useState(false);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [editingProject, setEditingProject] = useState<Project | null>(null);
	const [isOrganizeModalOpen, setIsOrganizeModalOpen] = useState(false);

	const [isUsageModalOpen, setIsUsageModalOpen] = useState(false);
	const [usageData, setUsageData] = useState<UsageData | null>(null);
	const [isUsageLoading, setIsUsageLoading] = useState(false);

	const [sequenceInput, setSequenceInput] = useState<string>('1');
	const [formData, setFormData] = useState<Omit<Project, 'id'>>({
		name: '',
		code: '',
		sequenceOrder: 1,
		isPractice: false,
		isYearBoundary: false,
		software: ProjectSoftware.Tinkercad,
		isAdvanced: false,
	});

	const standardProjects = useMemo(
		() => projects.filter((p) => !isProjectAdvancedTrack(p)).sort((a, b) => a.sequenceOrder - b.sequenceOrder),
		[projects],
	);

	const advancedProjects = useMemo(
		() => projects.filter((p) => isProjectAdvancedTrack(p)).sort((a, b) => a.sequenceOrder - b.sequenceOrder),
		[projects],
	);

	const tcAdvCount = useMemo(
		() => advancedProjects.filter((p) => p.software !== ProjectSoftware.SolidWorks).length,
		[advancedProjects],
	);

	const swCount = useMemo(
		() => advancedProjects.filter((p) => p.software === ProjectSoftware.SolidWorks).length,
		[advancedProjects],
	);

	useEffect(() => {
		let isMounted = true;
		const fetchInitialData = async () => {
			try {
				const data = await projectService.getAll();
				if (isMounted) {
					setProjects(sortProjectsByTrackAndOrder(data));
					setError(null);
				}
			} catch (err) {
				console.error(err);
				if (isMounted) setError('Błąd połączenia z API.');
			} finally {
				if (isMounted) setIsLoading(false);
			}
		};

		fetchInitialData();
		return () => {
			isMounted = false;
		};
	}, []);

	const handleRetry = async () => {
		setIsLoading(true);
		setError(null);
		try {
			const data = await projectService.getAll();
			setProjects(sortProjectsByTrackAndOrder(data));
		} catch (err) {
			console.error(err);
			setError('Błąd połączenia z API.');
		} finally {
			setIsLoading(false);
		}
	};

	const handleShowUsage = async (id: string) => {
		setIsUsageModalOpen(true);
		setIsUsageLoading(true);
		setUsageData(null);
		try {
			const data = await projectService.getUsage(id);
			setUsageData(data as unknown as UsageData);
		} catch (err) {
			console.error(err);
			toast.error('Błąd pobierania szczegółów projektu.');
			setIsUsageModalOpen(false);
		} finally {
			setIsUsageLoading(false);
		}
	};

	// Zapisuje przeliczoną kolejność wyłącznie dla wskazanych projektów (nie naruszając drugiej listy)
	const persistTrackUpdates = async (
		updatedAllProjects: Project[],
		itemsToSync: { id: string; sequenceOrder: number }[],
		showSuccessToast = true,
	) => {
		const sortedAll = sortProjectsByTrackAndOrder(updatedAllProjects);
		setProjects(sortedAll);
		try {
			if (itemsToSync.length > 0) {
				await projectService.reorder(itemsToSync);
			}
			if (showSuccessToast) {
				toast.success('Kolejność została pomyślnie zapisana!');
			}
		} catch (err) {
			console.error('Błąd zapisu kolejności:', err);
			toast.error('Błąd synchronizacji kolejności z serwerem.');
			handleRetry();
		}
	};

	const getTrackMaxForForm = (targetIsAdv: boolean) => {
		const trackList = targetIsAdv ? advancedProjects : standardProjects;
		if (editingProject) {
			const editingWasAdv = isProjectAdvancedTrack(editingProject);
			if (editingWasAdv === targetIsAdv) {
				return Math.max(1, trackList.length);
			}
		}
		return trackList.length + 1;
	};

	const openEditModal = (project: Project) => {
		const effectiveAdv = isProjectAdvancedTrack(project);
		setEditingProject(project);
		setFormData({
			name: project.name,
			code: project.code || '',
			sequenceOrder: project.sequenceOrder,
			isPractice: project.isPractice || false,
			isYearBoundary: project.isYearBoundary || false,
			software: project.software ?? ProjectSoftware.Tinkercad,
			isAdvanced: effectiveAdv,
		});
		setSequenceInput(String(project.sequenceOrder));
		setIsModalOpen(true);
	};

	const openAddModal = () => {
		setEditingProject(null);
		const defaultSoftware =
			softwareFilter === 'sw' ? ProjectSoftware.SolidWorks : ProjectSoftware.Tinkercad;
		const defaultIsAdv =
			softwareFilter === 'adv' || softwareFilter === 'tc_adv' || softwareFilter === 'sw';
		const nextOrder = (defaultIsAdv ? advancedProjects.length : standardProjects.length) + 1;

		setFormData({
			name: '',
			code: '',
			sequenceOrder: nextOrder,
			isPractice: false,
			isYearBoundary: false,
			software: defaultSoftware,
			isAdvanced: defaultIsAdv,
		});
		setSequenceInput(String(nextOrder));
		setIsModalOpen(true);
	};

	const handleCloseModal = () => {
		setIsModalOpen(false);
		setEditingProject(null);
	};

	const handleFormTrackChange = (newSoftware: ProjectSoftware, newIsAdvanced: boolean) => {
		const prevTrackAdv = isProjectAdvancedTrack(formData);
		const effectiveAdv = newSoftware === ProjectSoftware.SolidWorks ? true : newIsAdvanced;
		let nextSeq = formData.sequenceOrder;

		if (prevTrackAdv !== effectiveAdv) {
			const targetTrackList = effectiveAdv ? advancedProjects : standardProjects;
			if (editingProject && isProjectAdvancedTrack(editingProject) === effectiveAdv) {
				nextSeq = editingProject.sequenceOrder;
			} else {
				nextSeq = targetTrackList.length + 1;
			}
			setSequenceInput(String(nextSeq));
		}

		setFormData({
			...formData,
			software: newSoftware,
			isAdvanced: effectiveAdv,
			sequenceOrder: nextSeq,
		});
	};

	const moveProjectToPositionInTrack = async (
		project: Project,
		targetOrder: number,
		baseList: Project[] = projects,
		showSuccessToast = true,
	) => {
		const targetIsAdv = isProjectAdvancedTrack(project);
		const sameTrack = baseList
			.filter((p) => isProjectAdvancedTrack(p) === targetIsAdv && p.id !== project.id)
			.sort((a, b) => a.sequenceOrder - b.sequenceOrder);
		const otherTrack = baseList.filter((p) => isProjectAdvancedTrack(p) !== targetIsAdv);

		const clampedOrder = Math.max(1, Math.min(sameTrack.length + 1, targetOrder));
		sameTrack.splice(clampedOrder - 1, 0, project);

		const renumberedSameTrack = sameTrack.map((p, idx) => ({ ...p, sequenceOrder: idx + 1 }));
		const itemsToSync = renumberedSameTrack.map((p) => ({ id: p.id, sequenceOrder: p.sequenceOrder }));

		await persistTrackUpdates([...otherTrack, ...renumberedSameTrack], itemsToSync, showSuccessToast);
	};

	const handleMoveToEnd = async (project: Project) => {
		const targetIsAdv = isProjectAdvancedTrack(project);
		const trackLen = targetIsAdv ? advancedProjects.length : standardProjects.length;
		await moveProjectToPositionInTrack(project, trackLen, projects, false);
		toast.success(
			`Przeniesiono "${project.name}" na koniec listy ${targetIsAdv ? 'zaawansowanej' : 'zwykłej'} (#${trackLen})`,
		);
	};

	const handleOrganizeAdvancedSubtypes = async () => {
		const advTc = advancedProjects
			.filter((p) => p.software !== ProjectSoftware.SolidWorks)
			.sort((a, b) => a.sequenceOrder - b.sequenceOrder);
		const advSw = advancedProjects
			.filter((p) => p.software === ProjectSoftware.SolidWorks)
			.sort((a, b) => a.sequenceOrder - b.sequenceOrder);

		const renumberedAdv = [...advTc, ...advSw].map((p, idx) => ({
			...p,
			sequenceOrder: idx + 1,
		}));
		const itemsToSync = renumberedAdv.map((p) => ({ id: p.id, sequenceOrder: p.sequenceOrder }));

		await persistTrackUpdates([...standardProjects, ...renumberedAdv], itemsToSync, false);
		setIsOrganizeModalOpen(false);
		toast.success('Uporządkowano listę zaawansowaną: Tinkercad ADV ➡️ SolidWorks (od #1)!');
	};

	const handleNormalizeIndices = async () => {
		const renumberedStd = [...standardProjects]
			.sort((a, b) => a.sequenceOrder - b.sequenceOrder)
			.map((p, idx) => ({ ...p, sequenceOrder: idx + 1 }));

		const renumberedAdv = [...advancedProjects]
			.sort((a, b) => a.sequenceOrder - b.sequenceOrder)
			.map((p, idx) => ({ ...p, sequenceOrder: idx + 1 }));

		const allRenumbered = [...renumberedStd, ...renumberedAdv];
		const itemsToSync = allRenumbered.map((p) => ({ id: p.id, sequenceOrder: p.sequenceOrder }));

		await persistTrackUpdates(allRenumbered, itemsToSync, false);
		setIsOrganizeModalOpen(false);
		toast.success(
			`Znormalizowano obie listy osobno: Zwykłe (1..${renumberedStd.length}) oraz Zaawansowane (1..${renumberedAdv.length}).`,
		);
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setIsSubmitting(true);

		const effectiveIsAdv = formData.software === ProjectSoftware.SolidWorks ? true : formData.isAdvanced;
		const trackMax = getTrackMaxForForm(effectiveIsAdv);
		const parsedOrder = parseInt(sequenceInput, 10);
		const desiredOrder = !isNaN(parsedOrder) && parsedOrder > 0 ? Math.min(parsedOrder, trackMax) : trackMax;

		const payload = {
			...formData,
			name: formData.name.trim(),
			code: (formData.code || '').trim(),
			isAdvanced: effectiveIsAdv,
			sequenceOrder: desiredOrder,
		};

		try {
			if (editingProject) {
				const oldTrackAdv = isProjectAdvancedTrack(editingProject);
				const trackChanged = oldTrackAdv !== effectiveIsAdv;
				const orderChanged = desiredOrder !== editingProject.sequenceOrder;

				await projectService.update(editingProject.id, payload);
				const updatedEntity: Project = { ...editingProject, ...payload };

				if (trackChanged) {
					// 1. Zamykamy lukę na poprzedniej liście
					const oldTrackRemaining = projects
						.filter((p) => isProjectAdvancedTrack(p) === oldTrackAdv && p.id !== editingProject.id)
						.sort((a, b) => a.sequenceOrder - b.sequenceOrder)
						.map((p, idx) => ({ ...p, sequenceOrder: idx + 1 }));

					// 2. Wstawiamy na wybraną pozycję w nowej liście
					const newTrackList = projects
						.filter((p) => isProjectAdvancedTrack(p) === effectiveIsAdv && p.id !== editingProject.id)
						.sort((a, b) => a.sequenceOrder - b.sequenceOrder);
					const insertIdx = Math.max(0, Math.min(newTrackList.length, desiredOrder - 1));
					newTrackList.splice(insertIdx, 0, updatedEntity);
					const newTrackRenumbered = newTrackList.map((p, idx) => ({ ...p, sequenceOrder: idx + 1 }));

					const combined = [...oldTrackRemaining, ...newTrackRenumbered];
					const itemsToSync = combined.map((p) => ({ id: p.id, sequenceOrder: p.sequenceOrder }));
					await persistTrackUpdates(combined, itemsToSync, false);
				} else if (orderChanged) {
					const withUpdated = projects.map((p) => (p.id === editingProject.id ? updatedEntity : p));
					await moveProjectToPositionInTrack(updatedEntity, desiredOrder, withUpdated, false);
				} else {
					setProjects((prev) =>
						sortProjectsByTrackAndOrder(prev.map((p) => (p.id === editingProject.id ? updatedEntity : p))),
					);
				}
				toast.success('Projekt zaktualizowany!');
			} else {
				const created = await projectService.create(payload);
				const baseWithCreated = [...projects, created];
				await moveProjectToPositionInTrack(created, desiredOrder, baseWithCreated, false);
				toast.success(
					`Dodano na liście ${effectiveIsAdv ? 'zaawansowanej' : 'zwykłej'} na pozycji #${desiredOrder}!`,
				);
			}

			handleCloseModal();
		} catch (err: any) {
			console.error(err);
			const message = err.response?.data?.message || 'Operacja nieudana. Sprawdź konsolę.';
			toast.error(message);
		} finally {
			setIsSubmitting(false);
		}
	};

	const handleDelete = async (project: Project) => {
		if (
			window.confirm(
				'Czy na pewno chcesz usunąć ten projekt z bazy danych? Upewnij się wcześniej (ikona oka), że nikt z niego nie korzysta!',
			)
		) {
			const deletePromise = projectService.delete(project.id);
			toast.promise(deletePromise, {
				loading: 'Usuwanie...',
				success: 'Usunięto pomyślnie!',
				error: (err) => (err instanceof Error ? err.message : 'Błąd podczas usuwania (projekt pewnie jest w użyciu).'),
			});
			try {
				await deletePromise;
				const targetIsAdv = isProjectAdvancedTrack(project);
				const remaining = projects.filter((p) => p.id !== project.id);
				const sameTrackRenumbered = remaining
					.filter((p) => isProjectAdvancedTrack(p) === targetIsAdv)
					.sort((a, b) => a.sequenceOrder - b.sequenceOrder)
					.map((p, idx) => ({ ...p, sequenceOrder: idx + 1 }));
				const otherTrack = remaining.filter((p) => isProjectAdvancedTrack(p) !== targetIsAdv);

				await persistTrackUpdates(
					[...otherTrack, ...sameTrackRenumbered],
					sameTrackRenumbered.map((p) => ({ id: p.id, sequenceOrder: p.sequenceOrder })),
					false,
				);
			} catch (error) {
				console.error(error);
			}
		}
	};

	const filteredProjects = useMemo(() => {
		return projects.filter((p) => {
			const q = search.toLowerCase();
			const matchesSearch =
				p.name.toLowerCase().includes(q) || (p.code || '').toLowerCase().includes(q);
			if (!matchesSearch) return false;

			const isAdv = isProjectAdvancedTrack(p);

			if (softwareFilter === 'std') {
				return !isAdv;
			}
			if (softwareFilter === 'adv') {
				return isAdv;
			}
			if (softwareFilter === 'tc_adv') {
				return isAdv && p.software !== ProjectSoftware.SolidWorks;
			}
			if (softwareFilter === 'sw') {
				return p.software === ProjectSoftware.SolidWorks;
			}
			return true;
		});
	}, [projects, search, softwareFilter]);

	const handleDragEnd = async (result: DropResult) => {
		if (!result.destination) return;

		const startIndex = result.source.index;
		const endIndex = result.destination.index;
		if (startIndex === endIndex) return;

		const movedItem = filteredProjects[startIndex];
		const destItem = filteredProjects[endIndex];
		if (!movedItem || !destItem) return;

		const movedIsAdv = isProjectAdvancedTrack(movedItem);
		const destIsAdv = isProjectAdvancedTrack(destItem);

		if (movedIsAdv !== destIsAdv) {
			toast.error(
				'Lista zwykła i zaawansowana mają osobną numerację. Aby przenieść projekt między listami, użyj przycisku Edytuj.',
			);
			return;
		}

		// Zmiana kolejności wyłącznie w obrębie właściwej listy (Zwykłej albo Zaawansowanej)
		const fullTrack = [...(movedIsAdv ? advancedProjects : standardProjects)];
		const otherTrack = movedIsAdv ? standardProjects : advancedProjects;

		// Wyznaczamy widoczny podzbiór w obrębie tej ścieżki (obsługuje również podfiltry tc_adv / sw)
		const visibleInTrack = filteredProjects.filter((p) => isProjectAdvancedTrack(p) === movedIsAdv);
		const localStart = visibleInTrack.findIndex((p) => p.id === movedItem.id);
		const localEnd = visibleInTrack.findIndex((p) => p.id === destItem.id);
		if (localStart === -1 || localEnd === -1) return;

		const slotIndicesInFullTrack = visibleInTrack.map((vp) => fullTrack.findIndex((fp) => fp.id === vp.id));
		const reorderedSubset = [...visibleInTrack];
		const [removed] = reorderedSubset.splice(localStart, 1);
		reorderedSubset.splice(localEnd, 0, removed);

		slotIndicesInFullTrack.forEach((fullIdx, i) => {
			if (fullIdx !== -1) {
				fullTrack[fullIdx] = reorderedSubset[i];
			}
		});

		const renumberedTrack = fullTrack.map((p, idx) => ({
			...p,
			sequenceOrder: idx + 1,
		}));

		await persistTrackUpdates(
			[...otherTrack, ...renumberedTrack],
			renumberedTrack.map((p) => ({ id: p.id, sequenceOrder: p.sequenceOrder })),
		);
	};

	const isSearchActive = search.length > 0;
	const formIsAdvTrack = isProjectAdvancedTrack(formData);
	const currentTrackMax = getTrackMaxForForm(formIsAdvTrack);

	return (
		<div className="mx-auto w-full max-w-[1440px] p-4 md:p-8">
			<div className="mb-8 flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
				<div>
					<h1 className="text-3xl font-extrabold text-slate-800">Baza Projektów</h1>
					<p className="font-medium text-slate-500">
						Oddzielna numeracja pozycji dla projektów zwykłych (1..{standardProjects.length}) i zaawansowanych (1..{advancedProjects.length}).
					</p>
				</div>

				<div className="flex w-full flex-col gap-3 md:w-auto md:flex-row">
					<button
						onClick={() => setIsOrganizeModalOpen(true)}
						className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 font-bold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 md:w-auto text-sm"
						title="Narzędzia do naprawy i organizacji kolejności"
					>
						<Magic className="text-purple-600" /> Uporządkuj kolejność
					</button>
					<button
						onClick={() => navigate('/admin/projekty/masowo')}
						className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-orange-500 px-5 py-2.5 font-bold text-white shadow-sm transition-colors hover:bg-orange-600 md:w-auto"
					>
						<CloudArrowUpFill /> Masowy import
					</button>
					<button
						onClick={openAddModal}
						className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 font-bold text-white shadow-sm transition-colors hover:bg-blue-700 md:w-auto"
					>
						<PlusLg /> Dodaj Projekt
					</button>
				</div>
			</div>

			{isLoading && (
				<div className="flex animate-pulse justify-center p-10 text-blue-600">
					<p className="text-xl font-bold">Pobieranie danych z serwera...</p>
				</div>
			)}

			{error && !isLoading && (
				<div className="mb-6 flex items-center justify-between rounded-r-lg border-l-4 border-red-500 bg-red-50 p-4 shadow-sm">
					<p className="font-bold text-red-700">{error}</p>
					<button
						onClick={handleRetry}
						className="flex cursor-pointer items-center gap-2 rounded px-4 py-2 text-red-700 hover:bg-red-100"
					>
						<ArrowClockwise /> Spróbuj ponownie
					</button>
				</div>
			)}

			{!isLoading && !error && (
				<>
					{/* Zakładki dwóch niezależnych list pozycji */}
					<div className="mb-4 flex flex-wrap items-center gap-2">
						{[
							{ id: 'std', label: `Lista Zwykła — Harmonogram (${standardProjects.length})` },
							{ id: 'adv', label: `Lista Zaawansowana (${advancedProjects.length})` },
							{ id: 'tc_adv', label: `↳ Tinkercad ADV (${tcAdvCount})` },
							{ id: 'sw', label: `↳ SolidWorks (${swCount})` },
							{ id: 'all', label: `Wszystkie razem (${projects.length})` },
						].map((tab) => (
							<button
								key={tab.id}
								onClick={() => setSoftwareFilter(tab.id as ProjectFilterTab)}
								className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-bold transition-all ${
									softwareFilter === tab.id
										? tab.id === 'adv' || tab.id === 'tc_adv' || tab.id === 'sw'
											? 'bg-purple-700 text-white shadow-sm'
											: 'bg-slate-800 text-white shadow-sm'
										: 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
								}`}
							>
								{tab.label}
							</button>
						))}
					</div>

					<div className="mb-6 flex gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
						<div className="relative flex-1">
							<Search className="absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
							<input
								type="text"
								placeholder="Szukaj po nazwie lub kodzie..."
								className="w-full rounded-lg border border-slate-200 py-2 pr-4 pl-10 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
								value={search}
								onChange={(e) => setSearch(e.target.value)}
							/>
						</div>
					</div>

					{isSearchActive && (
						<div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-600">
							Tryb wyszukiwania jest aktywny. Zmiana kolejności (Drag & Drop) została zablokowana. Wyczyszczenie paska
							wyszukiwania przywróci tę funkcję.
						</div>
					)}

					<div className="w-full max-w-full overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
						<DragDropContext onDragEnd={handleDragEnd}>
							<table className="w-full min-w-[640px] text-left text-sm">
								<thead className="border-b border-slate-200 bg-slate-50">
									<tr>
										<th className="w-28 px-6 py-4 text-xs font-bold text-slate-400 uppercase">Pozycja</th>
										<th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase">Kod</th>
										<th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase">Nazwa Projektu</th>
										<th className="px-6 py-4 text-right text-xs font-bold text-slate-400 uppercase">Akcje</th>
									</tr>
								</thead>
								<Droppable droppableId="projects-table" isDropDisabled={isSearchActive}>
									{(provided) => (
										<tbody className="divide-y divide-slate-100" ref={provided.innerRef} {...provided.droppableProps}>
											{filteredProjects.map((project, index) => {
												const isAdv = isProjectAdvancedTrack(project);
												return (
													<Draggable
														key={project.id}
														draggableId={project.id}
														index={index}
														isDragDisabled={isSearchActive}
													>
														{(provided) => (
															<tr
																ref={provided.innerRef}
																{...provided.draggableProps}
																style={{ ...provided.draggableProps.style }}
																className="group hover:bg-slate-50/50"
															>
																<td className="px-6 py-4">
																	<div className="flex items-center gap-2.5">
																		<span
																			className={`min-w-[2.25rem] rounded-md px-1.5 py-0.5 text-center font-mono text-xs font-extrabold ${
																				isAdv
																					? 'bg-purple-50 text-purple-700 border border-purple-200'
																					: 'bg-slate-100 text-slate-600'
																			}`}
																			title={
																				isAdv
																					? `Pozycja #${project.sequenceOrder} na liście zaawansowanej`
																					: `Pozycja #${project.sequenceOrder} na liście zwykłej`
																			}
																		>
																			#{project.sequenceOrder}
																		</span>
																		<div {...provided.dragHandleProps} className="cursor-grab text-slate-300">
																			<GripVertical size={20} />
																		</div>
																	</div>
																</td>
																<td className="px-6 py-4 font-mono font-bold text-blue-600 whitespace-nowrap">
																	{project.code ? (
																		project.code
																	) : (
																		<span className="font-sans text-xs font-normal text-slate-300">—</span>
																	)}
																</td>
																<td className="w-full px-6 py-4 font-bold text-slate-700">
																	<div className="flex items-center gap-2 flex-wrap">
																		<span>{project.name}</span>
																		{project.software === ProjectSoftware.SolidWorks ? (
																			<span className="rounded bg-rose-100 px-2 py-0.5 text-[10px] font-black tracking-tighter text-rose-700 uppercase">
																				SolidWorks
																			</span>
																		) : project.isAdvanced ? (
																			<span className="rounded bg-purple-100 px-2 py-0.5 text-[10px] font-black tracking-tighter text-purple-700 uppercase">
																				Zaawansowany / Spoza harm.
																			</span>
																		) : (
																			<span className="rounded bg-sky-100 px-2 py-0.5 text-[10px] font-black tracking-tighter text-sky-700 uppercase">
																				Tinkercad
																			</span>
																		)}
																		{project.isPractice && (
																			<span className="rounded bg-yellow-100 px-2 py-0.5 text-[10px] font-black tracking-tighter text-yellow-800 uppercase">
																				Łatwe
																			</span>
																		)}
																		{project.isYearBoundary && (
																			<span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-black tracking-tighter text-white uppercase">
																				Koniec Roku
																			</span>
																		)}
																	</div>
																</td>
																<td className="px-6 py-4 text-right">
																	<div className="flex justify-end items-center gap-1">
																		<button
																			onClick={() => handleMoveToEnd(project)}
																			className="cursor-pointer p-2 text-slate-400 transition-colors hover:text-purple-600"
																			title={`Przenieś na koniec listy ${isAdv ? 'zaawansowanej' : 'zwykłej'}`}
																		>
																			<ArrowDownCircleFill size={18} />
																		</button>
																		<button
																			onClick={() => handleShowUsage(project.id)}
																			className="cursor-pointer p-2 text-slate-400 transition-colors hover:text-blue-600"
																			title="Sprawdź ilu uczniów to robi"
																		>
																			<EyeFill size={18} />
																		</button>
																		<button
																			onClick={() => openEditModal(project)}
																			className="cursor-pointer p-2 text-slate-400 transition-colors hover:text-green-600"
																		>
																			<PencilSquare size={18} />
																		</button>
																		<button
																			onClick={() => handleDelete(project)}
																			className="cursor-pointer p-2 text-slate-400 transition-colors hover:text-red-600"
																		>
																			<Trash size={18} />
																		</button>
																	</div>
																</td>
															</tr>
														)}
													</Draggable>
												);
											})}
											{provided.placeholder}
										</tbody>
									)}
								</Droppable>
							</table>
						</DragDropContext>
					</div>
				</>
			)}

			{/* MODAL USAGE */}
			{isUsageModalOpen && (
				<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
					<div className="flex max-h-[80vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
						<div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 p-6">
							<h2 className="text-xl font-bold text-slate-800">
								Szczegóły: <span className="text-blue-600">{usageData?.name || 'Ładowanie...'}</span>
							</h2>
							<button
								onClick={() => setIsUsageModalOpen(false)}
								className="cursor-pointer text-slate-400 hover:text-slate-600"
							>
								<XLg size={24} />
							</button>
						</div>

						<div className="flex-1 overflow-y-auto p-6">
							{isUsageLoading ? (
								<div className="animate-pulse py-10 text-center font-medium text-slate-500">Sprawdzanie bazy...</div>
							) : usageData ? (
								<div>
									<div className="mb-4 rounded-xl border border-blue-100 bg-blue-50 p-4">
										<p className="text-sm font-medium text-blue-800">Liczba przypisanych uczniów:</p>
										<p className="text-3xl font-black text-blue-900">{usageData.students?.length || 0}</p>
									</div>

									{usageData.students?.length > 0 ? (
										<div className="space-y-2">
											<h3 className="text-sm font-bold text-slate-700">Lista uczniów:</h3>
											<ul className="max-h-60 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-2 text-sm text-slate-600">
												{usageData.students.map((s, i) => (
													<li key={i} className="flex justify-between border-b border-slate-100 py-1 last:border-0">
														<span className="font-medium">{s.fullName}</span>
														<span className="text-xs text-slate-400">{s.groupName}</span>
													</li>
												))}
											</ul>
											<p className="mt-2 text-xs font-bold text-red-500">
												Nie możesz usunąć tego projektu, dopóki ci uczniowie go posiadają.
											</p>
										</div>
									) : (
										<p className="rounded-xl border border-green-200 bg-green-50 p-4 text-center font-bold text-green-600">
											Projekt nie ma przypisanych żadnych uczniów. Możesz go bezpiecznie usunąć!
										</p>
									)}
								</div>
							) : (
								<div className="text-center font-bold text-red-500">Nie udało się załadować danych.</div>
							)}
						</div>
					</div>
				</div>
			)}

			{/* MODAL EDYCJI / DODAWANIA */}
			{isModalOpen && (
				<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
					<div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
						<div className="mb-5 flex items-center justify-between">
							<h2 className="text-xl font-bold text-slate-800">
								{editingProject ? 'Edytuj projekt' : 'Dodaj nowy projekt'}
							</h2>
							<button
								onClick={handleCloseModal}
								className="cursor-pointer rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
							>
								<XLg />
							</button>
						</div>
						<form onSubmit={handleSubmit} className="flex flex-col gap-4">
							<div>
								<label className="mb-1 block text-sm font-bold text-slate-700">Nazwa Projektu *</label>
								<input
									type="text"
									required
									autoFocus
									placeholder="np. Ruchomy most zwodzony"
									value={formData.name}
									onChange={(e) => setFormData({ ...formData, name: e.target.value })}
									className="w-full rounded-lg border border-slate-300 p-2.5 outline-none focus:border-blue-500 focus:ring-1"
								/>
							</div>

							<div>
								<div className="mb-1 flex items-center justify-between">
									<label className="text-sm font-bold text-slate-700">Kod Projektu</label>
									<span className="text-xs font-medium text-slate-400">Opcjonalnie</span>
								</div>
								<input
									type="text"
									placeholder="np. C1 L1 (możesz zostawić puste)"
									value={formData.code}
									onChange={(e) => setFormData({ ...formData, code: e.target.value })}
									className="w-full rounded-lg border border-slate-300 p-2.5 outline-none focus:border-blue-500 focus:ring-1"
								/>
							</div>

							<div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
								<div>
									<label className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-600">
										Oprogramowanie
									</label>
									<select
										value={formData.software}
										onChange={(e) => {
											const sw = parseInt(e.target.value, 10) as ProjectSoftware;
											handleFormTrackChange(
												sw,
												sw === ProjectSoftware.SolidWorks ? true : formData.isAdvanced,
											);
										}}
										className="w-full rounded-lg border border-slate-300 p-2 outline-none focus:border-blue-500 focus:ring-1 bg-white text-sm font-medium"
									>
										<option value={ProjectSoftware.Tinkercad}>Tinkercad</option>
										<option value={ProjectSoftware.SolidWorks}>SolidWorks</option>
									</select>
								</div>

								<label className="flex cursor-pointer items-start gap-2 text-sm text-slate-800 pt-1">
									<input
										type="checkbox"
										checked={formIsAdvTrack}
										disabled={formData.software === ProjectSoftware.SolidWorks}
										onChange={(e) => handleFormTrackChange(formData.software, e.target.checked)}
										className="mt-0.5 h-4 w-4 cursor-pointer rounded border-slate-300 text-purple-600 focus:ring-purple-500"
									/>
									<div>
										<span className="font-semibold">
											Lista Zaawansowana (spoza zwykłego harmonogramu)
										</span>
										<p className="text-xs text-slate-500">
											{formData.software === ProjectSoftware.SolidWorks
												? 'Projekty SolidWorks należą zawsze do listy zaawansowanej.'
												: 'Posiada własną, niezależną numerację pozycji (1..N) oddzieloną od zwykłego harmonogramu.'}
										</p>
									</div>
								</label>
							</div>

							<div>
								<div className="mb-1 flex items-center justify-between gap-2">
									<label className="text-sm font-bold text-slate-700">
										Pozycja na liście{' '}
										<span className={formIsAdvTrack ? 'text-purple-700' : 'text-blue-700'}>
											{formIsAdvTrack ? 'Zaawansowanej' : 'Zwykłej'}
										</span>
									</label>
									<div className="flex items-center gap-1.5 text-xs">
										<button
											type="button"
											onClick={() => setSequenceInput('1')}
											className="cursor-pointer font-semibold text-blue-600 hover:underline"
										>
											Początek (1)
										</button>
										<span className="text-slate-300">|</span>
										<button
											type="button"
											onClick={() => setSequenceInput(String(currentTrackMax))}
											className="cursor-pointer font-semibold text-blue-600 hover:underline"
										>
											Koniec ({currentTrackMax})
										</button>
									</div>
								</div>
								<input
									type="number"
									min="1"
									placeholder={`Domyślnie na końcu (#${currentTrackMax})`}
									value={sequenceInput}
									onChange={(e) => setSequenceInput(e.target.value)}
									className="w-full rounded-lg border border-slate-300 p-2.5 font-mono font-bold outline-none focus:border-blue-500 focus:ring-1"
								/>
								<p className="mt-1 text-xs text-slate-500">
									Opcjonalnie — pozostawienie domyślnej wartości (lub pustego pola) doda projekt na końcu tej listy (#{currentTrackMax}) bez wpływu na drugą listę.
								</p>
							</div>

							<div className="flex flex-col gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
								<h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">Flagi w matrycy</h4>
								<label className="flex cursor-pointer items-center gap-2 text-sm text-slate-800">
									<input
										type="checkbox"
										checked={formData.isPractice}
										onChange={(e) => setFormData({ ...formData, isPractice: e.target.checked })}
										className="h-4 w-4 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-500"
									/>
									<span>Projekt dodatkowy (Łatwy / Żółty)</span>
								</label>

								<label className="flex cursor-pointer items-center gap-2 text-sm text-slate-800">
									<input
										type="checkbox"
										checked={formData.isYearBoundary}
										onChange={(e) => setFormData({ ...formData, isYearBoundary: e.target.checked })}
										className="h-4 w-4 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-500"
									/>
									<span>Koniec roku (Gruba czarna linia)</span>
								</label>
							</div>

							<div className="mt-2 flex gap-3">
								<button
									type="button"
									onClick={handleCloseModal}
									className="flex-1 cursor-pointer rounded-lg bg-slate-100 py-2.5 font-bold text-slate-700 hover:bg-slate-200"
								>
									Anuluj
								</button>
								<button
									type="submit"
									disabled={isSubmitting}
									className="flex-1 cursor-pointer rounded-lg bg-blue-600 py-2.5 font-bold text-white hover:bg-blue-700 disabled:bg-blue-400"
								>
									{isSubmitting ? 'Zapisywanie...' : editingProject ? 'Zapisz zmiany' : 'Stwórz Projekt'}
								</button>
							</div>
						</form>
					</div>
				</div>
			)}

			{/* MODAL ORGANIZACJI KOLEJNOŚCI */}
			{isOrganizeModalOpen && (
				<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
					<div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
						<div className="mb-6 flex items-center justify-between border-b border-slate-100 pb-4">
							<div className="flex items-center gap-2">
								<Magic className="text-xl text-purple-600" />
								<h2 className="text-xl font-bold text-slate-800">Uporządkuj kolejność w bazie</h2>
							</div>
							<button
								onClick={() => setIsOrganizeModalOpen(false)}
								className="cursor-pointer rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
							>
								<XLg />
							</button>
						</div>

						<p className="mb-6 text-sm text-slate-600">
							Narzędzia porządkowania działają na dwóch niezależnych listach pozycji: Zwykłej (1..{standardProjects.length}) oraz Zaawansowanej (1..{advancedProjects.length}).
						</p>

						<div className="space-y-4">
							<div className="rounded-xl border border-purple-200 bg-purple-50/50 p-4 transition-all hover:border-purple-300">
								<h3 className="flex items-center gap-2 font-bold text-purple-900">
									<SortNumericDown /> Lista Zaawansowana: Tinkercad ADV ➡️ SolidWorks
								</h3>
								<p className="mt-1 text-xs text-purple-700">
									Porządkuje wyłącznie listę zaawansowaną (od #1 do #{advancedProjects.length}): najpierw projekty zaawansowane Tinkercad, a po nich projekty SolidWorks. Lista zwykła nie zostaje zmieniona.
								</p>
								<button
									onClick={handleOrganizeAdvancedSubtypes}
									className="mt-3 w-full cursor-pointer rounded-lg bg-purple-600 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-purple-700"
								>
									Uporządkuj Zaawansowane: Tinkercad ADV ➡️ SolidWorks
								</button>
							</div>

							<div className="rounded-xl border border-slate-200 bg-slate-50 p-4 transition-all hover:border-slate-300">
								<h3 className="flex items-center gap-2 font-bold text-slate-800">
									<SortNumericDown /> Znormalizuj obie listy osobno (1..N i 1..M)
								</h3>
								<p className="mt-1 text-xs text-slate-600">
									Zachowuje obecną kolejność projektów, usuwając luki i duplikaty osobno na liście zwykłej (1..{standardProjects.length}) oraz osobno na liście zaawansowanej (1..{advancedProjects.length}).
								</p>
								<button
									onClick={handleNormalizeIndices}
									className="mt-3 w-full cursor-pointer rounded-lg bg-slate-700 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-slate-800"
								>
									Znormalizuj obie listy (1..{standardProjects.length} oraz 1..{advancedProjects.length})
								</button>
							</div>
						</div>

						<div className="mt-6 flex justify-end">
							<button
								type="button"
								onClick={() => setIsOrganizeModalOpen(false)}
								className="cursor-pointer rounded-lg bg-slate-100 px-5 py-2 text-sm font-bold text-slate-700 hover:bg-slate-200"
							>
								Zamknij
							</button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
