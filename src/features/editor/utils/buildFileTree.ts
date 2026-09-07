import { ProjectNode } from '../types/editor.type';

export interface TreeNode extends ProjectNode {
    children: TreeNode[];
}

const TYPE_ORDER: Record<string, number> = { folder: 0, file: 1, asset: 2, project: 3 };

const sortNodes = (nodes: TreeNode[]): TreeNode[] =>
    nodes
        .sort((first, second) => {
            const byType = (TYPE_ORDER[first.type] ?? 9) - (TYPE_ORDER[second.type] ?? 9);
            return byType !== 0 ? byType : first.name.localeCompare(second.name);
        })
        .map((node) => ({ ...node, children: sortNodes(node.children) }));

/**
 * Turns the gateway's flat node list into a nested tree.
 *
 * The project root node is unwrapped: its children become the top level, so the
 * sidebar shows the project's contents rather than a redundant root row.
 * Nodes whose parent is missing are lifted to the top level instead of being
 * dropped, so a malformed tree still shows everything.
 */
export const buildFileTree = (nodes: ProjectNode[]): TreeNode[] => {
    const byId = new Map<string, TreeNode>();
    nodes.forEach((node) => byId.set(node.id, { ...node, children: [] }));

    const projectRootIds = new Set(
        nodes.filter((node) => node.type === 'project').map((node) => node.id)
    );

    const roots: TreeNode[] = [];

    byId.forEach((node) => {
        if (projectRootIds.has(node.id)) {
            return;
        }

        const parent = node.parentId ? byId.get(node.parentId) : undefined;

        if (!parent || projectRootIds.has(node.parentId)) {
            roots.push(node);
            return;
        }

        parent.children.push(node);
    });

    return sortNodes(roots);
};

/** Ids of every folder on the path to `nodeId`, so the tree can auto-expand. */
export const getAncestorIds = (nodes: ProjectNode[], nodeId: string): string[] => {
    const byId = new Map(nodes.map((node) => [node.id, node]));
    const ancestors: string[] = [];

    let current = byId.get(nodeId);
    while (current?.parentId) {
        const parent = byId.get(current.parentId);
        if (!parent) {
            break;
        }
        ancestors.push(parent.id);
        current = parent;
    }

    return ancestors;
};
