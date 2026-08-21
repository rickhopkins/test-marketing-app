export type ViewId = 'collect' | 'report';

interface ViewTabsProps {
	view: ViewId;
	onChange: (view: ViewId) => void;
}

const TABS: ReadonlyArray<{ id: ViewId; label: string }> = [
	{ id: 'collect', label: 'Collect' },
	{ id: 'report', label: 'Report' }
];

export function ViewTabs({ view, onChange }: ViewTabsProps) {
	return (
		<div className="tabs" role="tablist" aria-label="Views">
			{TABS.map((tab) => (
				<button
					key={tab.id}
					type="button"
					role="tab"
					id={`tab-${tab.id}`}
					className={tab.id === view ? 'tab tab-active' : 'tab'}
					aria-selected={tab.id === view}
					aria-controls={`panel-${tab.id}`}
					onClick={() => onChange(tab.id)}
				>
					{tab.label}
				</button>
			))}
		</div>
	);
}
