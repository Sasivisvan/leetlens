/*
 * LeetLens — autocomplete data: keywords, library members and DSA snippets
 * per language. Snippets use Monaco/VS Code snippet syntax.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else {
    root.__LeetLens = root.__LeetLens || {};
    root.__LeetLens.snippets = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const S = (prefix, label, body, doc) => ({ prefix, label, body: Array.isArray(body) ? body.join('\n') : body, doc });

  /* ------------------------------- C++ ------------------------------- */
  const cpp = {
    keywords: ['auto', 'break', 'case', 'class', 'const', 'constexpr', 'continue', 'default', 'delete', 'do', 'else', 'enum', 'false', 'for', 'if', 'inline', 'long long', 'namespace', 'new', 'nullptr', 'private', 'public', 'return', 'sizeof', 'static', 'struct', 'switch', 'template', 'this', 'true', 'typedef', 'unsigned', 'using', 'virtual', 'void', 'while', 'int', 'long', 'double', 'char', 'bool', 'string'],
    members: ['vector', 'unordered_map', 'unordered_set', 'map', 'set', 'multiset', 'multimap', 'priority_queue', 'queue', 'deque', 'stack', 'pair', 'tuple', 'bitset', 'make_pair', 'make_tuple', 'push_back', 'emplace_back', 'pop_back', 'push', 'pop', 'top', 'front', 'back', 'size', 'empty', 'clear', 'begin', 'end', 'rbegin', 'rend', 'insert', 'erase', 'find', 'count', 'contains', 'substr', 'to_string', 'stoi', 'stol', 'stoll', 'sort', 'stable_sort', 'reverse', 'lower_bound', 'upper_bound', 'binary_search', 'max_element', 'min_element', 'accumulate', 'iota', 'fill', 'memset', 'swap', 'max', 'min', 'abs', 'gcd', 'lcm', 'next_permutation', 'unique', '__builtin_popcount', '__builtin_clz', '__builtin_ctz', 'INT_MAX', 'INT_MIN', 'LLONG_MAX', 'LLONG_MIN', 'greater<int>()', 'less<int>()', 'first', 'second', 'resize', 'assign', 'isdigit', 'isalpha', 'isalnum', 'tolower', 'toupper'],
    snippets: [
      S('fori', 'for i loop', 'for (int ${1:i} = 0; ${1:i} < ${2:n}; ${1:i}++) {\n\t$0\n}', 'Index loop 0 → n'),
      S('forr', 'reverse for loop', 'for (int ${1:i} = ${2:n} - 1; ${1:i} >= 0; ${1:i}--) {\n\t$0\n}', 'Index loop n-1 → 0'),
      S('fore', 'range-based for', 'for (auto& ${1:x} : ${2:nums}) {\n\t$0\n}', 'For-each loop'),
      S('all', 'begin(), end()', '${1:v}.begin(), ${1:v}.end()', 'Whole-range iterator pair'),
      S('vi', 'vector<int>', 'vector<int> ${1:v}(${2:n}, ${3:0});', 'Sized int vector'),
      S('vvi', 'vector<vector<int>>', 'vector<vector<int>> ${1:dp}(${2:n}, vector<int>(${3:m}, ${4:0}));', '2-D int table'),
      S('umap', 'unordered_map', 'unordered_map<${1:int}, ${2:int}> ${3:mp};', 'Hash map'),
      S('minpq', 'min-heap', 'priority_queue<${1:int}, vector<${1:int}>, greater<${1:int}>> ${2:pq};', 'Min-heap'),
      S('maxpq', 'max-heap', 'priority_queue<${1:int}> ${2:pq};', 'Max-heap'),
      S('bs', 'binary search', ['int lo = ${1:0}, hi = ${2:n - 1};', 'while (lo <= hi) {', '\tint mid = lo + (hi - lo) / 2;', '\tif (${3:check(mid)}) {', '\t\t${4:hi = mid - 1;}', '\t} else {', '\t\t${5:lo = mid + 1;}', '\t}', '}', '$0'], 'Overflow-safe binary search'),
      S('sw', 'sliding window', ['int l = 0;', 'for (int r = 0; r < ${1:n}; r++) {', '\t${2:// add s[r] to window}', '\twhile (${3:/* window invalid */ false}) {', '\t\t${4:// remove s[l]}', '\t\tl++;', '\t}', '\t${5:best = max(best, r - l + 1);}', '}'], 'Sliding window (two pointers)'),
      S('tp', 'two pointers', ['int l = 0, r = ${1:n} - 1;', 'while (l < r) {', '\t$0', '\tl++; r--;', '}'], 'Two pointers from both ends'),
      S('ps', 'prefix sum', ['vector<long long> pre(${1:n} + 1, 0);', 'for (int i = 0; i < ${1:n}; i++) pre[i + 1] = pre[i] + ${2:nums}[i];', '// sum of [l, r] = pre[r + 1] - pre[l]'], 'Prefix sums'),
      S('dirs', '4 directions', 'int dirs[4][2] = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};', 'Grid neighbour offsets'),
      S('bfs', 'BFS (grid)', ['queue<pair<int, int>> q;', 'q.push({${1:sr}, ${2:sc}});', 'vector<vector<bool>> seen(m, vector<bool>(n, false));', 'seen[${1:sr}][${2:sc}] = true;', 'int dirs[4][2] = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};', 'while (!q.empty()) {', '\tauto [r, c] = q.front(); q.pop();', '\tfor (auto& d : dirs) {', '\t\tint nr = r + d[0], nc = c + d[1];', '\t\tif (nr < 0 || nc < 0 || nr >= m || nc >= n || seen[nr][nc]) continue;', '\t\tseen[nr][nc] = true;', '\t\tq.push({nr, nc});', '\t}', '}'], 'Breadth-first search on a grid'),
      S('dfs', 'DFS (lambda)', ['function<void(int)> dfs = [&](int ${1:u}) {', '\tvis[${1:u}] = true;', '\tfor (int v : ${2:adj}[${1:u}]) if (!vis[v]) dfs(v);', '};'], 'Recursive DFS as a lambda'),
      S('adj', 'adjacency list', ['vector<vector<int>> adj(${1:n});', 'for (auto& e : ${2:edges}) {', '\tadj[e[0]].push_back(e[1]);', '\tadj[e[1]].push_back(e[0]);', '}'], 'Build an undirected graph'),
      S('uf', 'union-find', ['vector<int> parent(${1:n}), rnk(${1:n}, 0);', 'iota(parent.begin(), parent.end(), 0);', 'function<int(int)> find = [&](int x) { return parent[x] == x ? x : parent[x] = find(parent[x]); };', 'auto unite = [&](int a, int b) {', '\ta = find(a); b = find(b);', '\tif (a == b) return false;', '\tif (rnk[a] < rnk[b]) swap(a, b);', '\tparent[b] = a;', '\tif (rnk[a] == rnk[b]) rnk[a]++;', '\treturn true;', '};'], 'Disjoint set union with path compression'),
      S('topo', 'topological sort', ['vector<int> indeg(${1:n}, 0), order;', 'for (int u = 0; u < ${1:n}; u++) for (int v : adj[u]) indeg[v]++;', 'queue<int> q;', 'for (int u = 0; u < ${1:n}; u++) if (!indeg[u]) q.push(u);', 'while (!q.empty()) {', '\tint u = q.front(); q.pop();', '\torder.push_back(u);', '\tfor (int v : adj[u]) if (--indeg[v] == 0) q.push(v);', '}'], "Kahn's algorithm"),
      S('dijkstra', 'Dijkstra', ['vector<long long> dist(${1:n}, LLONG_MAX);', 'priority_queue<pair<long long, int>, vector<pair<long long, int>>, greater<>> pq;', 'dist[${2:src}] = 0; pq.push({0, ${2:src}});', 'while (!pq.empty()) {', '\tauto [d, u] = pq.top(); pq.pop();', '\tif (d > dist[u]) continue;', '\tfor (auto [v, w] : adj[u]) {', '\t\tif (dist[u] + w < dist[v]) { dist[v] = dist[u] + w; pq.push({dist[v], v}); }', '\t}', '}'], 'Shortest paths with a min-heap'),
      S('memo', 'memoized recursion', ['vector<int> memo(${1:n} + 1, -1);', 'function<int(int)> go = [&](int i) -> int {', '\tif (${2:i <= 0}) return ${3:0};', '\tif (memo[i] != -1) return memo[i];', '\treturn memo[i] = ${4:go(i - 1)};', '};'], 'Top-down DP'),
      S('trie', 'trie node', ['struct TrieNode {', '\tTrieNode* next[26] = {};', '\tbool end = false;', '};'], 'Trie node (lowercase letters)'),
      S('mod', 'MOD constant', 'const int MOD = 1e9 + 7;', '10^9 + 7'),
      S('modpow', 'fast power mod', ['long long modpow(long long b, long long e, long long m) {', '\tlong long r = 1; b %= m;', '\twhile (e) { if (e & 1) r = r * b % m; b = b * b % m; e >>= 1; }', '\treturn r;', '}'], 'Binary exponentiation'),
      S('fastio', 'fast I/O', 'ios::sync_with_stdio(false); cin.tie(nullptr);', 'Speed up iostreams'),
      S('sortc', 'sort with comparator', 'sort(${1:v}.begin(), ${1:v}.end(), [](const auto& a, const auto& b) { return ${2:a[0] < b[0]}; });', 'Custom sort'),
    ],
  };
  const c = { keywords: cpp.keywords.filter((k) => !['class', 'namespace', 'template', 'virtual', 'nullptr', 'auto', 'string', 'private', 'public', 'this', 'new', 'delete', 'using'].includes(k)), members: ['malloc', 'calloc', 'free', 'memset', 'memcpy', 'qsort', 'strlen', 'strcmp', 'abs', 'INT_MAX', 'INT_MIN', 'sizeof', 'returnSize', 'NULL'], snippets: cpp.snippets.filter((s) => ['fori', 'forr', 'bs', 'tp', 'mod'].includes(s.prefix)) };

  /* ------------------------------- Java ------------------------------ */
  const java = {
    keywords: ['abstract', 'boolean', 'break', 'byte', 'case', 'catch', 'char', 'class', 'continue', 'default', 'do', 'double', 'else', 'enum', 'extends', 'final', 'finally', 'float', 'for', 'if', 'implements', 'import', 'instanceof', 'int', 'interface', 'long', 'new', 'null', 'private', 'protected', 'public', 'return', 'short', 'static', 'super', 'switch', 'this', 'throw', 'throws', 'try', 'void', 'while', 'var', 'true', 'false', 'String'],
    members: ['HashMap', 'HashSet', 'ArrayList', 'LinkedList', 'ArrayDeque', 'PriorityQueue', 'TreeMap', 'TreeSet', 'Deque', 'Queue', 'Stack', 'List', 'Map', 'Set', 'Arrays', 'Collections', 'Math', 'Integer', 'Long', 'Character', 'StringBuilder', 'Integer.MAX_VALUE', 'Integer.MIN_VALUE', 'Long.MAX_VALUE', 'Arrays.sort', 'Arrays.fill', 'Arrays.asList', 'Arrays.stream', 'Collections.sort', 'Collections.reverse', 'Math.max', 'Math.min', 'Math.abs', 'Math.pow', 'Math.sqrt', 'getOrDefault', 'put', 'putIfAbsent', 'computeIfAbsent', 'merge', 'containsKey', 'containsValue', 'get', 'remove', 'add', 'addAll', 'offer', 'poll', 'peek', 'push', 'pop', 'isEmpty', 'size', 'length', 'length()', 'charAt', 'toCharArray', 'substring', 'indexOf', 'equals', 'append', 'toString', 'reverse', 'keySet', 'values', 'entrySet', 'getKey', 'getValue', 'firstKey', 'lastKey', 'floorKey', 'ceilingKey', 'pollFirst', 'pollLast', 'offerFirst', 'offerLast', 'peekFirst', 'peekLast', 'Character.isDigit', 'Character.isLetter', 'String.valueOf', 'Integer.parseInt'],
    snippets: [
      S('fori', 'for i loop', 'for (int ${1:i} = 0; ${1:i} < ${2:n}; ${1:i}++) {\n\t$0\n}', 'Index loop 0 → n'),
      S('forr', 'reverse for loop', 'for (int ${1:i} = ${2:n} - 1; ${1:i} >= 0; ${1:i}--) {\n\t$0\n}', 'Index loop n-1 → 0'),
      S('fore', 'enhanced for', 'for (${1:int} ${2:x} : ${3:nums}) {\n\t$0\n}', 'For-each loop'),
      S('hm', 'HashMap', 'Map<${1:Integer}, ${2:Integer}> ${3:map} = new HashMap<>();', 'Hash map'),
      S('hs', 'HashSet', 'Set<${1:Integer}> ${2:set} = new HashSet<>();', 'Hash set'),
      S('al', 'ArrayList', 'List<${1:Integer}> ${2:list} = new ArrayList<>();', 'Dynamic array'),
      S('dq', 'ArrayDeque', 'Deque<${1:Integer}> ${2:dq} = new ArrayDeque<>();', 'Stack / queue'),
      S('minpq', 'min-heap', 'PriorityQueue<${1:Integer}> ${2:pq} = new PriorityQueue<>();', 'Min-heap'),
      S('maxpq', 'max-heap', 'PriorityQueue<${1:Integer}> ${2:pq} = new PriorityQueue<>(Collections.reverseOrder());', 'Max-heap'),
      S('bs', 'binary search', ['int lo = ${1:0}, hi = ${2:n - 1};', 'while (lo <= hi) {', '\tint mid = lo + (hi - lo) / 2;', '\tif (${3:check(mid)}) {', '\t\t${4:hi = mid - 1;}', '\t} else {', '\t\t${5:lo = mid + 1;}', '\t}', '}'], 'Overflow-safe binary search'),
      S('sw', 'sliding window', ['int l = 0;', 'for (int r = 0; r < ${1:n}; r++) {', '\t${2:// add r}', '\twhile (${3:false}) {', '\t\t${4:// remove l}', '\t\tl++;', '\t}', '}'], 'Sliding window'),
      S('ps', 'prefix sum', ['long[] pre = new long[${1:n} + 1];', 'for (int i = 0; i < ${1:n}; i++) pre[i + 1] = pre[i] + ${2:nums}[i];'], 'Prefix sums'),
      S('dirs', '4 directions', 'int[][] dirs = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};', 'Grid neighbour offsets'),
      S('bfs', 'BFS (grid)', ['Deque<int[]> q = new ArrayDeque<>();', 'q.offer(new int[]{${1:sr}, ${2:sc}});', 'boolean[][] seen = new boolean[m][n];', 'seen[${1:sr}][${2:sc}] = true;', 'int[][] dirs = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};', 'while (!q.isEmpty()) {', '\tint[] cur = q.poll();', '\tfor (int[] d : dirs) {', '\t\tint nr = cur[0] + d[0], nc = cur[1] + d[1];', '\t\tif (nr < 0 || nc < 0 || nr >= m || nc >= n || seen[nr][nc]) continue;', '\t\tseen[nr][nc] = true;', '\t\tq.offer(new int[]{nr, nc});', '\t}', '}'], 'Breadth-first search on a grid'),
      S('adj', 'adjacency list', ['List<List<Integer>> adj = new ArrayList<>();', 'for (int i = 0; i < ${1:n}; i++) adj.add(new ArrayList<>());', 'for (int[] e : ${2:edges}) { adj.get(e[0]).add(e[1]); adj.get(e[1]).add(e[0]); }'], 'Build an undirected graph'),
      S('uf', 'union-find', ['int[] parent;', 'int find(int x) { return parent[x] == x ? x : (parent[x] = find(parent[x])); }', 'boolean union(int a, int b) {', '\ta = find(a); b = find(b);', '\tif (a == b) return false;', '\tparent[a] = b;', '\treturn true;', '}'], 'Disjoint set union'),
      S('memo', 'memo map', 'Map<${1:Integer}, ${2:Integer}> memo = new HashMap<>();', 'Memo table'),
      S('sortc', 'sort with comparator', 'Arrays.sort(${1:arr}, (a, b) -> ${2:Integer.compare(a[0], b[0])});', 'Custom sort'),
      S('mod', 'MOD constant', 'static final int MOD = 1_000_000_007;', '10^9 + 7'),
      S('sb', 'StringBuilder', 'StringBuilder ${1:sb} = new StringBuilder();', 'Mutable string'),
    ],
  };

  /* ------------------------------ Python ----------------------------- */
  const python = {
    keywords: ['and', 'as', 'assert', 'break', 'class', 'continue', 'def', 'del', 'elif', 'else', 'except', 'False', 'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'None', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'True', 'try', 'while', 'with', 'yield', 'self'],
    members: ['len', 'range', 'enumerate', 'zip', 'sorted', 'reversed', 'sum', 'min', 'max', 'abs', 'any', 'all', 'map', 'filter', 'list', 'dict', 'set', 'tuple', 'int', 'str', 'float', 'bool', 'ord', 'chr', 'divmod', 'pow', 'isinstance', 'collections', 'Counter', 'defaultdict', 'deque', 'OrderedDict', 'heapq', 'heappush', 'heappop', 'heapify', 'heappushpop', 'nlargest', 'nsmallest', 'bisect', 'bisect_left', 'bisect_right', 'insort', 'math', 'inf', "float('inf')", 'gcd', 'lcm', 'isqrt', 'comb', 'perm', 'functools', 'cache', 'lru_cache', 'reduce', 'itertools', 'accumulate', 'permutations', 'combinations', 'product', 'append', 'appendleft', 'pop', 'popleft', 'extend', 'insert', 'remove', 'index', 'count', 'sort', 'reverse', 'items', 'keys', 'values', 'get', 'setdefault', 'join', 'split', 'strip', 'replace', 'startswith', 'endswith', 'isdigit', 'isalpha', 'isalnum', 'lower', 'upper', 'List', 'Optional', 'Dict', 'Set', 'Tuple', 'TreeNode', 'ListNode', 'SortedList'],
    snippets: [
      S('fori', 'for i in range', 'for ${1:i} in range(${2:n}):\n\t$0', 'Index loop'),
      S('fore', 'for i, x in enumerate', 'for ${1:i}, ${2:x} in enumerate(${3:nums}):\n\t$0', 'Index + value loop'),
      S('forr', 'reverse range', 'for ${1:i} in range(${2:n} - 1, -1, -1):\n\t$0', 'Index loop n-1 → 0'),
      S('dd', 'defaultdict', '${1:d} = defaultdict(${2:int})', 'Default dict'),
      S('cnt', 'Counter', '${1:cnt} = Counter(${2:nums})', 'Frequency count'),
      S('dq', 'deque', '${1:q} = deque([${2}])', 'Double-ended queue'),
      S('hpush', 'heappush', 'heapq.heappush(${1:heap}, ${2:x})', 'Push to min-heap'),
      S('hpop', 'heappop', '${1:x} = heapq.heappop(${2:heap})', 'Pop from min-heap'),
      S('bs', 'binary search', ['lo, hi = ${1:0}, ${2:len(nums) - 1}', 'while lo <= hi:', '\tmid = (lo + hi) // 2', '\tif ${3:check(mid)}:', '\t\t${4:hi = mid - 1}', '\telse:', '\t\t${5:lo = mid + 1}'], 'Binary search'),
      S('sw', 'sliding window', ['l = 0', 'for r in range(len(${1:s})):', '\t${2:# add s[r]}', '\twhile ${3:False}:', '\t\t${4:# remove s[l]}', '\t\tl += 1', '\t${5:best = max(best, r - l + 1)}'], 'Sliding window'),
      S('tp', 'two pointers', ['l, r = 0, len(${1:nums}) - 1', 'while l < r:', '\t$0', '\tl += 1', '\tr -= 1'], 'Two pointers'),
      S('ps', 'prefix sum', 'pre = [0, *accumulate(${1:nums})]  # sum(l..r) = pre[r + 1] - pre[l]', 'Prefix sums'),
      S('dirs', '4 directions', 'dirs = [(1, 0), (-1, 0), (0, 1), (0, -1)]', 'Grid neighbour offsets'),
      S('bfs', 'BFS (grid)', ['q = deque([(${1:sr}, ${2:sc})])', 'seen = {(${1:sr}, ${2:sc})}', 'while q:', '\tr, c = q.popleft()', '\tfor dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):', '\t\tnr, nc = r + dr, c + dc', '\t\tif 0 <= nr < m and 0 <= nc < n and (nr, nc) not in seen:', '\t\t\tseen.add((nr, nc))', '\t\t\tq.append((nr, nc))'], 'Breadth-first search on a grid'),
      S('dfs', 'DFS (recursive)', ['def dfs(${1:u}):', '\tseen.add(${1:u})', '\tfor v in ${2:graph}[${1:u}]:', '\t\tif v not in seen:', '\t\t\tdfs(v)'], 'Depth-first search'),
      S('adj', 'adjacency list', ['graph = defaultdict(list)', 'for u, v in ${1:edges}:', '\tgraph[u].append(v)', '\tgraph[v].append(u)'], 'Build an undirected graph'),
      S('uf', 'union-find', ['parent = list(range(${1:n}))', 'def find(x):', '\twhile parent[x] != x:', '\t\tparent[x] = parent[parent[x]]', '\t\tx = parent[x]', '\treturn x', 'def union(a, b):', '\ta, b = find(a), find(b)', '\tif a == b:', '\t\treturn False', '\tparent[a] = b', '\treturn True'], 'Disjoint set union'),
      S('memo', '@cache', ['@cache', 'def ${1:dp}(${2:i}):', '\tif ${3:i < 0}:', '\t\treturn ${4:0}', '\treturn $0'], 'Memoized recursion'),
      S('topo', 'topological sort', ['indeg = [0] * ${1:n}', 'for u in range(${1:n}):', '\tfor v in graph[u]:', '\t\tindeg[v] += 1', 'q = deque(u for u in range(${1:n}) if indeg[u] == 0)', 'order = []', 'while q:', '\tu = q.popleft()', '\torder.append(u)', '\tfor v in graph[u]:', '\t\tindeg[v] -= 1', '\t\tif indeg[v] == 0:', '\t\t\tq.append(v)'], "Kahn's algorithm"),
      S('dijkstra', 'Dijkstra', ['dist = [inf] * ${1:n}', 'dist[${2:src}] = 0', 'pq = [(0, ${2:src})]', 'while pq:', '\td, u = heapq.heappop(pq)', '\tif d > dist[u]:', '\t\tcontinue', '\tfor v, w in graph[u]:', '\t\tif d + w < dist[v]:', '\t\t\tdist[v] = d + w', '\t\t\theapq.heappush(pq, (dist[v], v))'], 'Shortest paths'),
      S('grid2', '2-D list', '${1:dp} = [[${2:0}] * ${3:m} for _ in range(${4:n})]', '2-D table (no aliasing)'),
      S('mod', 'MOD constant', 'MOD = 10**9 + 7', '10^9 + 7'),
      S('inf', 'infinity', "float('inf')", 'Positive infinity'),
    ],
  };

  /* --------------------------- JavaScript ---------------------------- */
  const javascript = {
    keywords: ['await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'default', 'delete', 'do', 'else', 'false', 'finally', 'for', 'function', 'if', 'in', 'instanceof', 'let', 'new', 'null', 'of', 'return', 'switch', 'this', 'throw', 'true', 'try', 'typeof', 'undefined', 'var', 'while', 'yield'],
    members: ['Map', 'Set', 'Array', 'Array.from', 'Object.keys', 'Object.values', 'Object.entries', 'Math.max', 'Math.min', 'Math.floor', 'Math.ceil', 'Math.abs', 'Math.sqrt', 'Math.trunc', 'Number.MAX_SAFE_INTEGER', 'Number.MIN_SAFE_INTEGER', 'Infinity', 'BigInt', 'push', 'pop', 'shift', 'unshift', 'slice', 'splice', 'concat', 'sort', 'reverse', 'join', 'split', 'indexOf', 'includes', 'find', 'findIndex', 'filter', 'map', 'reduce', 'forEach', 'some', 'every', 'fill', 'flat', 'length', 'has', 'get', 'set', 'add', 'delete', 'clear', 'size', 'keys', 'values', 'entries', 'charAt', 'charCodeAt', 'String.fromCharCode', 'padStart', 'repeat', 'substring', 'toLowerCase', 'toUpperCase', 'trim', 'parseInt', 'toString', 'localeCompare', 'MinPriorityQueue', 'MaxPriorityQueue', 'PriorityQueue', 'enqueue', 'dequeue', 'front', 'isEmpty'],
    snippets: [
      S('fori', 'for i loop', 'for (let ${1:i} = 0; ${1:i} < ${2:n}; ${1:i}++) {\n\t$0\n}', 'Index loop'),
      S('forr', 'reverse for loop', 'for (let ${1:i} = ${2:n} - 1; ${1:i} >= 0; ${1:i}--) {\n\t$0\n}', 'Index loop n-1 → 0'),
      S('fore', 'for…of', 'for (const ${1:x} of ${2:nums}) {\n\t$0\n}', 'For-of loop'),
      S('arr2', '2-D array', 'const ${1:dp} = Array.from({ length: ${2:n} }, () => new Array(${3:m}).fill(${4:0}));', '2-D table (no aliasing)'),
      S('cnt', 'frequency map', ['const cnt = new Map();', 'for (const x of ${1:nums}) cnt.set(x, (cnt.get(x) ?? 0) + 1);'], 'Count occurrences'),
      S('bs', 'binary search', ['let lo = ${1:0}, hi = ${2:nums.length - 1};', 'while (lo <= hi) {', '\tconst mid = (lo + hi) >> 1;', '\tif (${3:check(mid)}) {', '\t\t${4:hi = mid - 1;}', '\t} else {', '\t\t${5:lo = mid + 1;}', '\t}', '}'], 'Binary search'),
      S('sw', 'sliding window', ['let l = 0;', 'for (let r = 0; r < ${1:s}.length; r++) {', '\t${2:// add s[r]}', '\twhile (${3:false}) {', '\t\t${4:// remove s[l]}', '\t\tl++;', '\t}', '}'], 'Sliding window'),
      S('ps', 'prefix sum', ['const pre = new Array(${1:nums}.length + 1).fill(0);', 'for (let i = 0; i < ${1:nums}.length; i++) pre[i + 1] = pre[i] + ${1:nums}[i];'], 'Prefix sums'),
      S('dirs', '4 directions', 'const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];', 'Grid neighbour offsets'),
      S('bfs', 'BFS (queue with head index)', ['const q = [${1:start}];', 'let head = 0;', 'while (head < q.length) {', '\tconst cur = q[head++];', '\t$0', '}'], 'O(1) dequeue without shift()'),
      S('adj', 'adjacency list', ['const adj = Array.from({ length: ${1:n} }, () => []);', 'for (const [u, v] of ${2:edges}) { adj[u].push(v); adj[v].push(u); }'], 'Build an undirected graph'),
      S('uf', 'union-find', ['const parent = Array.from({ length: ${1:n} }, (_, i) => i);', 'const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));', 'const union = (a, b) => {', '\ta = find(a); b = find(b);', '\tif (a === b) return false;', '\tparent[a] = b;', '\treturn true;', '};'], 'Disjoint set union'),
      S('memo', 'memoized recursion', ['const memo = new Map();', 'const go = (i) => {', '\tif (${1:i < 0}) return ${2:0};', '\tif (memo.has(i)) return memo.get(i);', '\tconst res = ${3:go(i - 1)};', '\tmemo.set(i, res);', '\treturn res;', '};'], 'Top-down DP'),
      S('minpq', 'MinPriorityQueue', 'const ${1:pq} = new MinPriorityQueue(${2:(x) => x});', 'LeetCode built-in heap'),
      S('sortn', 'numeric sort', '${1:nums}.sort((a, b) => a - b);', 'Sort numbers ascending'),
      S('mod', 'MOD constant', 'const MOD = 1e9 + 7;', '10^9 + 7'),
    ],
  };
  const typescript = {
    keywords: javascript.keywords.concat(['number', 'string', 'boolean', 'type', 'interface', 'as', 'readonly', 'enum', 'keyof', 'never', 'unknown', 'any', 'void']),
    members: javascript.members.concat(['Record', 'Partial', 'ReadonlyArray']),
    snippets: javascript.snippets.map((s) =>
      s.prefix === 'arr2' ? S('arr2', '2-D array', 'const ${1:dp}: number[][] = Array.from({ length: ${2:n} }, () => new Array(${3:m}).fill(${4:0}));', '2-D table') : s.prefix === 'cnt' ? S('cnt', 'frequency map', ['const cnt = new Map<number, number>();', 'for (const x of ${1:nums}) cnt.set(x, (cnt.get(x) ?? 0) + 1);'], 'Count occurrences') : s
    ),
  };

  /* -------------------------------- Go ------------------------------- */
  const golang = {
    keywords: ['break', 'case', 'chan', 'const', 'continue', 'default', 'defer', 'else', 'for', 'func', 'go', 'if', 'import', 'interface', 'map', 'package', 'range', 'return', 'select', 'struct', 'switch', 'type', 'var', 'nil', 'true', 'false', 'int', 'int64', 'string', 'bool', 'byte', 'rune'],
    members: ['len', 'cap', 'append', 'make', 'copy', 'delete', 'sort.Ints', 'sort.Slice', 'sort.Strings', 'sort.Search', 'strings.Builder', 'strings.Split', 'strings.Join', 'strconv.Itoa', 'strconv.Atoi', 'math.MaxInt', 'math.MinInt', 'math.MaxInt32', 'math.Abs', 'max', 'min', 'container/heap', 'heap.Push', 'heap.Pop', 'heap.Init'],
    snippets: [
      S('fori', 'for i loop', 'for ${1:i} := 0; ${1:i} < ${2:n}; ${1:i}++ {\n\t$0\n}', 'Index loop'),
      S('fore', 'for range', 'for ${1:i}, ${2:x} := range ${3:nums} {\n\t$0\n}', 'Range loop'),
      S('mp', 'map', '${1:m} := make(map[${2:int}]${3:int})', 'Hash map'),
      S('bs', 'binary search', ['lo, hi := ${1:0}, ${2:len(nums)-1}', 'for lo <= hi {', '\tmid := lo + (hi-lo)/2', '\tif ${3:check(mid)} {', '\t\t${4:hi = mid - 1}', '\t} else {', '\t\t${5:lo = mid + 1}', '\t}', '}'], 'Binary search'),
      S('dirs', '4 directions', 'dirs := [][2]int{{1, 0}, {-1, 0}, {0, 1}, {0, -1}}', 'Grid neighbour offsets'),
      S('grid2', '2-D slice', ['${1:dp} := make([][]int, ${2:n})', 'for i := range ${1:dp} {', '\t${1:dp}[i] = make([]int, ${3:m})', '}'], '2-D table'),
    ],
  };

  const data = { cpp, c, java, python, python3: python, javascript, typescript, golang };

  /** All languages that get completions. */
  const languages = Object.keys(data);
  return { data, languages };
});
