import { NextResponse } from 'next/server';

export async function POST(request) {
  try {
    const body = await request.json();
    const data = body.data;

    if (!Array.isArray(data)) {
      return NextResponse.json({ is_success: false, message: "Invalid input schema, data must be an array" }, { status: 400 });
    }

    const {
      hierarchies,
      invalid_entries,
      duplicate_edges,
      summary
    } = processGraph(data);

    const responsePayload = {
      user_id: "johndoe_17091999",
      email_id: "john.doe@college.edu",
      college_roll_number: "21CS1001",
      hierarchies,
      invalid_entries,
      duplicate_edges,
      summary
    };

    const response = NextResponse.json(responsePayload);
    // Adding standard CORS headers
    response.headers.set('Access-Control-Allow-Origin', '*');
    response.headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    return response;

  } catch (err) {
    return NextResponse.json({ is_success: false, message: "Server Error" }, { status: 500 });
  }
}

function processGraph(data) {
  const invalid_entries = [];
  const validEdges = [];
  const seenEdges = new Set();
  const duplicateEdgesSet = new Set();

  for (const raw of data) {
    if (typeof raw !== 'string') {
       invalid_entries.push(String(raw));
       continue;
    }
    const str = raw.trim();
    if (!/^[A-Z]->[A-Z]$/.test(str)) {
      invalid_entries.push(raw);
      continue;
    }
    const [u, v] = str.split("->");
    if (u === v) {
      // Self-loop — treated as invalid
      invalid_entries.push(raw);
      continue; 
    }
    
    // Exact duplicate edge logic
    if (seenEdges.has(str)) {
      duplicateEdgesSet.add(str);
      continue;
    }
    seenEdges.add(str);
    validEdges.push(str);
  }

  const parentOf = {};
  const childrenOf = {};
  const nodes = new Set();

  const activeEdges = [];

  for (const edge of validEdges) {
    const [u, v] = edge.split("->");
    nodes.add(u);
    nodes.add(v);

    if (v in parentOf) {
      // Diamond / multi-parent case: discard subsequent parent edges
      continue;
    }
    parentOf[v] = u;
    if (!childrenOf[u]) childrenOf[u] = [];
    childrenOf[u].push(v);
    if (!childrenOf[v]) childrenOf[v] = []; // ensure child exists in map
    activeEdges.push(edge);
  }

  // WCC (Weakly Connected Components) logic using activeEdges
  const adjUndirected = {};
  for (const n of nodes) adjUndirected[n] = [];
  for (const edge of activeEdges) {
    const [u, v] = edge.split("->");
    adjUndirected[u].push(v);
    adjUndirected[v].push(u);
  }

  const visited = new Set();
  const components = [];

  // BFS to build components
  for (const n of nodes) {
    if (!visited.has(n)) {
      const compNodes = [];
      const queue = [n];
      visited.add(n);
      while (queue.length > 0) {
        const curr = queue.shift();
        compNodes.push(curr);
        for (const neighbor of adjUndirected[curr]) {
          if (!visited.has(neighbor)) {
            visited.add(neighbor);
            queue.push(neighbor);
          }
        }
      }
      components.push(compNodes);
    }
  }

  const hierarchies = [];
  let total_trees = 0;
  let total_cycles = 0;
  let largest_tree_depth = 0;
  let largest_tree_root = "";

  for (const comp of components) {
    const inDegree0 = comp.filter(n => !(n in parentOf));

    if (inDegree0.length === 1) {
      // Non-cyclic Tree (1 root)
      const root = inDegree0[0];
      const { tree, depth } = buildTreeInfo(root, childrenOf);
      total_trees += 1;

      if (
        depth > largest_tree_depth || 
        (depth === largest_tree_depth && (!largest_tree_root || root.localeCompare(largest_tree_root) < 0))
      ) {
        largest_tree_depth = depth;
        largest_tree_root = root;
      }

      hierarchies.push({
        root,
        tree,
        depth
      });
    } else if (inDegree0.length === 0) {
      // Pure Cycle Group (0 roots)
      total_cycles += 1;
      const sortedComp = [...comp].sort();
      const lexSmallest = sortedComp[0];
      
      hierarchies.push({
        root: lexSmallest,
        tree: {},
        has_cycle: true
      });
    }
  }

  return {
    hierarchies,
    invalid_entries,
    duplicate_edges: Array.from(duplicateEdgesSet),
    summary: {
      total_trees,
      total_cycles,
      largest_tree_root: largest_tree_root || null
    }
  };
}

function buildTreeInfo(root, childrenOf) {
  const tree = {};
  tree[root] = {};
  
  const children = childrenOf[root] || [];
  let maxChildDepth = 0;

  for (const child of children) {
    const { tree: childTree, depth: childDepth } = buildTreeInfo(child, childrenOf);
    tree[root][child] = childTree[child]; // merge the nested branch
    if (childDepth > maxChildDepth) {
      maxChildDepth = childDepth;
    }
  }

  // Depth is 1 (the node itself) + max depth of children
  return { tree, depth: 1 + maxChildDepth };
}

export function GET() {
  const response = NextResponse.json({ message: "Use POST to submit data to /bfhl" });
  response.headers.set('Access-Control-Allow-Origin', '*');
  response.headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  return response;
}

export function OPTIONS() {
  const response = new NextResponse(null, { status: 204 });
  response.headers.set('Access-Control-Allow-Origin', '*');
  response.headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  return response;
}
