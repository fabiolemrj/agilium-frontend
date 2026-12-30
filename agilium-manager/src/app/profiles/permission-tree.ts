import { PermissionArea } from './profile-directory.models';

export interface PermissionTreeRow {
  areaId: string;
  title: string;
  tag: number | null;
  selected: boolean;
  depth: number;
}

function compareAreas(left: PermissionArea, right: PermissionArea): number {
  return left.order - right.order || Number(left.areaId) - Number(right.areaId);
}

export function buildPermissionRows(areas: readonly PermissionArea[]): PermissionTreeRow[] {
  const byHierarchy = new Map<number, PermissionArea[]>();
  for (const area of areas) {
    const group = byHierarchy.get(area.hierarchy);
    if (group) {
      group.push(area);
    } else {
      byHierarchy.set(area.hierarchy, [area]);
    }
  }

  const rows: PermissionTreeRow[] = [];
  const visited = new Set<string>();

  const visit = (parentHierarchy: number, depth: number): void => {
    const children = [...(byHierarchy.get(parentHierarchy) ?? [])].sort(compareAreas);
    for (const area of children) {
      if (visited.has(area.areaId)) {
        continue;
      }

      visited.add(area.areaId);
      rows.push({
        areaId: area.areaId,
        title: area.title,
        tag: area.tag,
        selected: area.selected,
        depth,
      });

      if (area.subItem !== 0) {
        visit(area.subItem, depth + 1);
      }
    }
  };

  visit(1, 0);

  // Preserva areas fora da hierarquia alcancada para nao omitir dados.
  for (const area of [...areas].sort(compareAreas)) {
    if (visited.has(area.areaId)) {
      continue;
    }

    visited.add(area.areaId);
    rows.push({
      areaId: area.areaId,
      title: area.title,
      tag: area.tag,
      selected: area.selected,
      depth: 0,
    });

    if (area.subItem !== 0) {
      visit(area.subItem, 1);
    }
  }

  return rows;
}
