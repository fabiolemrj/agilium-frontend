import { buildPermissionRows } from './permission-tree';
import { PermissionArea } from './profile-directory.models';

function area(
  areaId: string,
  hierarchy: number,
  order: number,
  subItem: number,
  selected: boolean,
): PermissionArea {
  return { areaId, title: `Area ${areaId}`, hierarchy, order, subItem, tag: null, selected };
}

describe('buildPermissionRows', () => {
  it('orders roots and children by hierarchy, order and depth', () => {
    const rows = buildPermissionRows([
      area('10', 1, 2, 11, true),
      area('20', 1, 1, 0, false),
      area('11', 11, 2, 0, true),
      area('12', 11, 1, 12, false),
      area('13', 12, 1, 0, true),
    ]);

    expect(rows.map((row) => [row.areaId, row.depth])).toEqual([
      ['20', 0],
      ['10', 0],
      ['12', 1],
      ['13', 2],
      ['11', 1],
    ]);
    expect(rows[0].selected).toBe(false);
    expect(rows[1].selected).toBe(true);
  });

  it('appends areas unreachable from a root instead of dropping them', () => {
    const rows = buildPermissionRows([area('10', 1, 1, 0, true), area('99', 50, 1, 0, false)]);

    expect(rows.map((row) => [row.areaId, row.depth])).toEqual([
      ['10', 0],
      ['99', 0],
    ]);
  });

  it('does not loop when a subItem points back to an ancestor hierarchy', () => {
    const rows = buildPermissionRows([area('10', 1, 1, 11, true), area('11', 11, 1, 1, false)]);

    expect(rows.map((row) => row.areaId)).toEqual(['10', '11']);
  });
});
