import type { TreeNode } from "../lib/alignment";

type Laid = { node: TreeNode; x: number; y: number; children: Laid[] };

/** Rectangular phylogram. The tree is unrooted evidence drawn with an arbitrary (midpoint-of-last-join) root. */
export default function TreeView({ root }: { root: TreeNode }) {
  let leaf = 0;
  let maxX = 0;
  const lay = (node: TreeNode, depth: number): Laid => {
    const x = depth + node.length;
    if (x > maxX) maxX = x;
    if (!node.children.length) return { node, x, y: leaf++, children: [] };
    const children = node.children.map((child) => lay(child, x));
    return { node, x, y: (children[0].y + children[children.length - 1].y) / 2, children };
  };
  const tree = lay(root, 0);
  const leaves = leaf;
  const rowHeight = 24;
  const left = 12;
  const labelSpace = 190;
  const width = 640;
  const plot = width - left - labelSpace;
  const scale = maxX > 0 ? plot / maxX : 1;
  const height = Math.max(60, leaves * rowHeight + 36);
  const px = (x: number) => left + x * scale;
  const py = (y: number) => 14 + y * rowHeight + rowHeight / 2;
  const paths: string[] = [];
  const labels: { x: number; y: number; name: string }[] = [];
  const walk = (laid: Laid, parentX: number | null) => {
    if (parentX !== null) paths.push(`M${px(parentX)} ${py(laid.y)}H${px(laid.x)}`);
    if (laid.children.length) {
      paths.push(`M${px(laid.x)} ${py(laid.children[0].y)}V${py(laid.children[laid.children.length - 1].y)}`);
      laid.children.forEach((child) => walk(child, laid.x));
    } else labels.push({ x: px(laid.x) + 6, y: py(laid.y) + 4, name: laid.node.name ?? "" });
  };
  walk(tree, null);
  const barLength = niceBar(maxX / 4);
  return (
    <svg className="tree-svg w-full" viewBox={`0 0 ${width} ${height + 24}`} role="img" aria-label="Neighbour-joining tree of the compared sequences">
      <path d={paths.join("")} />
      {labels.map((label) => <text key={label.name} x={label.x} y={label.y}>{label.name}</text>)}
      {barLength > 0 && (
        <g>
          <path d={`M${left} ${height + 8}H${left + barLength * scale}`} />
          <text x={left + barLength * scale + 6} y={height + 12}>{barLength} substitutions/site</text>
        </g>
      )}
    </svg>
  );
}

function niceBar(target: number) {
  if (!(target > 0)) return 0;
  const exponent = Math.floor(Math.log10(target));
  const base = 10 ** exponent;
  const fraction = target / base;
  return (fraction >= 5 ? 5 : fraction >= 2 ? 2 : 1) * base;
}
