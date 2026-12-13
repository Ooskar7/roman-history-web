function Territory({ territory, path }) {
  const { region, controller, controlType, relationships } = territory;
  const contested = controlType === "contested";
  const client = relationships.some((relation) => relation.kind === "client");
  const [x, y] = path.center;
  const label = region.mapLabel ?? territory.feature.properties.label;
  return (
    <g data-region={region.id} data-controller={controller?.id}>
      <path
        d={path.d}
        fill={contested ? "#5b7f95" : controller.color}
        fillOpacity={controlType === "direct" ? ".93" : ".8"}
        stroke={contested ? "#364552" : "#562e23"}
        strokeDasharray={contested ? "4 3" : undefined}
        strokeLinejoin="round"
        strokeWidth="1.1"
      />
      {(client || contested) && <path d={path.d} fill="url(#atlas-hatch)" />}
      {label && (
        <text x={x} y={y} className="atlas-region-label" textAnchor="middle">{label}</text>
      )}
    </g>
  );
}

export default function PoliticalLayer({ state, pathFor }) {
  return (
    <g clipPath="url(#atlas-shore)">
      <defs>
        <pattern id="atlas-hatch" width="5" height="5" patternUnits="userSpaceOnUse">
          <path d="M0 5 5 0" stroke="#fff4cc" strokeWidth="1.5" />
        </pattern>
      </defs>
      {state.territories.map((territory) => (
        <Territory key={territory.region.id} territory={territory} path={pathFor(territory.feature)} />
      ))}
      {state.campaigns.map((campaign) => (
        <path key={campaign.id} data-campaign={campaign.id} d={pathFor(campaign.feature).d}
          fill="none" stroke="#57221b" strokeWidth="2.5" strokeDasharray="6 4" />
      ))}
    </g>
  );
}
