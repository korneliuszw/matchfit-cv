import { useState, useEffect, useCallback } from "react";
import type { Template } from "../../shared/types.ts";
import {
	getCustomTemplates,
	setCustomTemplates,
} from "../../shared/storage.ts";

interface UseCustomTemplatesResult {
	templates: readonly Template[];
	isLoading: boolean;
	addTemplate: (template: Template) => Promise<void>;
	removeTemplate: (id: string) => Promise<void>;
}

export function useCustomTemplates(): UseCustomTemplatesResult {
	const [templates, setTemplatesState] = useState<readonly Template[]>([]);
	const [isLoading, setIsLoading] = useState(true);

	useEffect(() => {
		let cancelled = false;

		getCustomTemplates().then((stored) => {
			if (cancelled) return;
			setTemplatesState(stored ?? []);
			setIsLoading(false);
		});

		return () => {
			cancelled = true;
		};
	}, []);

	const addTemplate = useCallback(
		async (template: Template): Promise<void> => {
			const updated = [...templates, template];
			await setCustomTemplates([...updated]);
			setTemplatesState([...updated]);
		},
		[templates],
	);

	const removeTemplate = useCallback(
		async (id: string): Promise<void> => {
			const updated = templates.filter((t) => t.id !== id);
			await setCustomTemplates([...updated]);
			setTemplatesState([...updated]);
		},
		[templates],
	);

	return { templates, isLoading, addTemplate, removeTemplate };
}
