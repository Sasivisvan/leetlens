// Run with: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../src/analyzer.js');

const t = (lang, code, opts) => A.analyze(code, lang, opts);

const cases = [
  // ---------------- C++ ----------------
  ['cpp two-sum brute', 'cpp', `class Solution {
public:
    vector<int> twoSum(vector<int>& nums, int target) {
        for (int i = 0; i < nums.size(); i++)
            for (int j = i + 1; j < nums.size(); j++)
                if (nums[i] + nums[j] == target) return {i, j};
        return {};
    }
};`, 'O(n²)', 'O(1)'],
  ['cpp two-sum hash', 'cpp', `class Solution {
public:
    vector<int> twoSum(vector<int>& nums, int target) {
        unordered_map<int,int> seen;
        for (int i = 0; i < nums.size(); i++) {
            int need = target - nums[i];
            if (seen.count(need)) return {seen[need], i};
            seen[nums[i]] = i;
        }
        return {};
    }
};`, 'O(n)', 'O(n)'],
  ['cpp sort + loop', 'cpp', `class Solution {
public:
    int f(vector<int>& a) {
        sort(a.begin(), a.end());
        int r = 0;
        for (int x : a) r += x;
        return r;
    }
};`, 'O(n log n)', 'O(1)'],
  ['cpp binary search', 'cpp', `class Solution {
public:
    int search(vector<int>& nums, int target) {
        int lo = 0, hi = nums.size() - 1;
        while (lo <= hi) {
            int mid = lo + (hi - lo) / 2;
            if (nums[mid] == target) return mid;
            if (nums[mid] < target) lo = mid + 1; else hi = mid - 1;
        }
        return -1;
    }
};`, 'O(log n)', 'O(1)'],
  ['cpp dp 2d', 'cpp', `class Solution {
public:
    int lcs(string a, string b) {
        int n = a.size(), m = b.size();
        vector<vector<int>> dp(n + 1, vector<int>(m + 1, 0));
        for (int i = 1; i <= n; i++)
            for (int j = 1; j <= m; j++)
                dp[i][j] = a[i-1] == b[j-1] ? dp[i-1][j-1] + 1 : max(dp[i-1][j], dp[i][j-1]);
        return dp[n][m];
    }
};`, 'O(n²)', 'O(n²)'],
  ['cpp fib exp', 'cpp', `class Solution {
public:
    int fib(int n) {
        if (n < 2) return n;
        return fib(n - 1) + fib(n - 2);
    }
};`, 'O(2ⁿ)', 'O(n)'],
  ['cpp sliding window', 'cpp', `class Solution {
public:
    int lengthOfLongestSubstring(string s) {
        unordered_map<char,int> cnt;
        int l = 0, best = 0;
        for (int r = 0; r < s.size(); r++) {
            cnt[s[r]]++;
            while (cnt[s[r]] > 1) { cnt[s[l]]--; l++; }
            best = max(best, r - l + 1);
        }
        return best;
    }
};`, 'O(n)', 'O(n)'],
  ['cpp monotonic stack', 'cpp', `class Solution {
public:
    vector<int> dailyTemperatures(vector<int>& t) {
        vector<int> res(t.size());
        stack<int> st;
        for (int i = 0; i < t.size(); i++) {
            while (!st.empty() && t[st.top()] < t[i]) { res[st.top()] = i - st.top(); st.pop(); }
            st.push(i);
        }
        return res;
    }
};`, 'O(n)', 'O(n)'],
  ['cpp bfs grid', 'cpp', `class Solution {
public:
    int numIslands(vector<vector<char>>& grid) {
        int m = grid.size(), n = grid[0].size(), c = 0;
        int dirs[4][2] = {{1,0},{-1,0},{0,1},{0,-1}};
        for (int i = 0; i < m; i++) for (int j = 0; j < n; j++) if (grid[i][j] == '1') {
            c++;
            queue<pair<int,int>> q; q.push({i,j}); grid[i][j] = '0';
            while (!q.empty()) {
                auto [x, y] = q.front(); q.pop();
                for (auto& d : dirs) {
                    int nx = x + d[0], ny = y + d[1];
                    if (nx >= 0 && ny >= 0 && nx < m && ny < n && grid[nx][ny] == '1') { grid[nx][ny] = '0'; q.push({nx, ny}); }
                }
            }
        }
        return c;
    }
};`, 'O(n²)', null], // each cell enqueued once overall (n = side length)
  ['cpp grid dfs', 'cpp', `class Solution {
public:
    void dfs(vector<vector<char>>& g, int i, int j) {
        if (i < 0 || j < 0 || i >= g.size() || j >= g[0].size() || g[i][j] != '1') return;
        g[i][j] = '0';
        dfs(g, i + 1, j); dfs(g, i - 1, j); dfs(g, i, j + 1); dfs(g, i, j - 1);
    }
    int numIslands(vector<vector<char>>& grid) {
        int c = 0;
        for (int i = 0; i < grid.size(); i++)
            for (int j = 0; j < grid[0].size(); j++)
                if (grid[i][j] == '1') { c++; dfs(grid, i, j); }
        return c;
    }
};`, null, null],
  ['cpp pow halving', 'cpp', `class Solution {
public:
    double myPow(double x, long long n) {
        if (n == 0) return 1;
        if (n < 0) return 1 / myPow(x, -n);
        double half = myPow(x, n / 2);
        return n % 2 ? half * half * x : half * half;
    }
};`, 'O(log n)', 'O(log n)'],
  ['cpp heap topk', 'cpp', `class Solution {
public:
    int findKthLargest(vector<int>& nums, int k) {
        priority_queue<int, vector<int>, greater<int>> pq;
        for (int x : nums) { pq.push(x); if (pq.size() > k) pq.pop(); }
        return pq.top();
    }
};`, 'O(n log n)', 'O(n)'],
  ['cpp digits loop', 'cpp', `class Solution {
public:
    int reverse(int x) {
        long r = 0;
        while (x != 0) { r = r * 10 + x % 10; x /= 10; }
        return r;
    }
};`, 'O(log n)', 'O(1)'],
  ['cpp memo lambda', 'cpp', `class Solution {
public:
    int climbStairs(int n) {
        vector<int> memo(n + 1, -1);
        function<int(int)> go = [&](int i) -> int {
            if (i <= 1) return 1;
            if (memo[i] != -1) return memo[i];
            return memo[i] = go(i - 1) + go(i - 2);
        };
        return go(n);
    }
};`, 'O(n)', 'O(n)'],
  ['java sliding window jump', 'java', `class Solution {
    public int lengthOfLongestSubstring(String s) {
        Map<Character, Integer> last = new HashMap<>();
        int best = 0, left = 0;
        for (int right = 0; right < s.length(); right++) {
            char c = s.charAt(right);
            while (last.containsKey(c) && last.get(c) >= left) {
                left = last.get(c) + 1;
            }
            last.put(c, right);
            best = Math.max(best, right - left + 1);
        }
        return best;
    }
}`, 'O(n)', 'O(n)'],
  ['cpp inner while reset per outer is quadratic', 'cpp', `class Solution {
public:
    int f(vector<int>& a) {
        int c = 0;
        for (int i = 0; i < a.size(); i++) {
            int j = i;
            while (j < a.size()) { j = j + 1; c++; }
        }
        return c;
    }
};`, 'O(n²)', 'O(1)'],
  ['java set re-created per iteration is O(n) space', 'java', `class Solution {
    public int lengthOfLongestSubstring(String s) {
        int best = 0;
        for (int i = 0; i < s.length(); i++) {
            for (int j = i; j < s.length(); j++) {
                Set<Character> seen = new HashSet<>();
                boolean ok = true;
                for (int k = i; k <= j; k++) {
                    if (!seen.add(s.charAt(k))) { ok = false; break; }
                }
                if (ok) best = Math.max(best, j - i + 1);
            }
        }
        return best;
    }
}`, 'O(n³)', 'O(n)'],
  ['cpp pairs collected in nested loops is O(n²) space', 'cpp', `class Solution {
public:
    vector<vector<int>> pairs(vector<int>& a) {
        vector<vector<int>> res;
        for (int i = 0; i < a.size(); i++)
            for (int j = i + 1; j < a.size(); j++)
                res.push_back({a[i], a[j]});
        return res;
    }
};`, 'O(n²)', 'O(n²)'],
  // ---------------- Python ----------------
  ['py two-sum hash', 'python3', `class Solution:
    def twoSum(self, nums: List[int], target: int) -> List[int]:
        seen = {}
        for i, x in enumerate(nums):
            if target - x in seen:
                return [seen[target - x], i]
            seen[x] = i
`, 'O(n)', 'O(n)'],
  ['py brute', 'python3', `class Solution:
    def twoSum(self, nums, target):
        n = len(nums)
        for i in range(n):
            for j in range(i + 1, n):
                if nums[i] + nums[j] == target:
                    return [i, j]
`, 'O(n²)', 'O(1)'],
  ['py lru fib', 'python3', `class Solution:
    def fib(self, n: int) -> int:
        @cache
        def f(i):
            if i < 2:
                return i
            return f(i - 1) + f(i - 2)
        return f(n)
`, 'O(n)', 'O(n)'],
  ['py exp fib', 'python3', `class Solution:
    def fib(self, n: int) -> int:
        if n < 2:
            return n
        return self.fib(n - 1) + self.fib(n - 2)
`, 'O(2ⁿ)', 'O(n)'],
  ['py subsets backtracking', 'python3', `class Solution:
    def subsets(self, nums):
        res = []
        def bt(start, path):
            res.append(path[:])
            for i in range(start, len(nums)):
                path.append(nums[i])
                bt(i + 1, path)
                path.pop()
        bt(0, [])
        return res
`, 'O(n · 2ⁿ)', null],
  ['py permutations', 'python3', `class Solution:
    def permute(self, nums):
        res, used = [], [False] * len(nums)
        def bt(path):
            if len(path) == len(nums):
                res.append(path[:]); return
            for i in range(len(nums)):
                if used[i]: continue
                used[i] = True; path.append(nums[i])
                bt(path)
                path.pop(); used[i] = False
        bt([])
        return res
`, 'O(n · n!)', null],
  ['py tree dfs', 'python3', `class Solution:
    def maxDepth(self, root: Optional[TreeNode]) -> int:
        if not root:
            return 0
        return 1 + max(self.maxDepth(root.left), self.maxDepth(root.right))
`, 'O(n)', 'O(n)'],
  ['py bfs', 'python3', `class Solution:
    def levelOrder(self, root):
        if not root: return []
        q, res = deque([root]), []
        while q:
            level = []
            for _ in range(len(q)):
                node = q.popleft()
                level.append(node.val)
                if node.left: q.append(node.left)
                if node.right: q.append(node.right)
            res.append(level)
        return res
`, 'O(n)', 'O(n)'],
  ['py pop0 in loop', 'python3', `class Solution:
    def f(self, nums):
        q = list(nums)
        while q:
            x = q.pop(0)
        return 0
`, null, null],
  ['py comprehension nested', 'python3', `class Solution:
    def f(self, n):
        grid = [[0] * n for _ in range(n)]
        return sum(grid[i][j] for i in range(n) for j in range(n))
`, 'O(n²)', 'O(n²)'],
  ['py sorted in loop', 'python3', `class Solution:
    def f(self, nums):
        out = []
        for x in nums:
            out.append(sorted(nums))
        return out
`, 'O(n² log n)', null],
  // ---------------- Java ----------------
  ['java hash', 'java', `class Solution {
    public int[] twoSum(int[] nums, int target) {
        Map<Integer, Integer> map = new HashMap<>();
        for (int i = 0; i < nums.length; i++) {
            if (map.containsKey(target - nums[i])) return new int[]{map.get(target - nums[i]), i};
            map.put(nums[i], i);
        }
        return new int[0];
    }
}`, 'O(n)', 'O(n)'],
  ['java treemap in loop', 'java', `class Solution {
    public int f(int[] nums) {
        TreeMap<Integer, Integer> tm = new TreeMap<>();
        for (int x : nums) tm.put(x, tm.getOrDefault(x, 0) + 1);
        return tm.size();
    }
}`, 'O(n log n)', 'O(n)'],
  ['java string compare', 'java', `class Solution {
    public boolean f(String s) {
        if (s == "abc") return true;
        System.out.println(s);
        return false;
    }
}`, 'O(1)', 'O(1)'],
  // ---------------- JavaScript ----------------
  ['js hash', 'javascript', `var twoSum = function(nums, target) {
    const m = new Map();
    for (let i = 0; i < nums.length; i++) {
        if (m.has(target - nums[i])) return [m.get(target - nums[i]), i];
        m.set(nums[i], i);
    }
};`, 'O(n)', 'O(n)'],
  ['js functional nested', 'javascript', `var f = function(nums) {
    return nums.map(x => nums.filter(y => y > x).length);
};`, 'O(n²)', null],
  ['js indexOf in loop', 'javascript', `var f = function(nums) {
    let c = 0;
    for (const x of nums) if (nums.indexOf(x * 2) !== -1) c++;
    return c;
};`, 'O(n²)', 'O(1)'],
  ['js no semicolons', 'javascript', `const f = (a) => {
  let s = 0
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < a.length; j++) s += a[i] * a[j]
  }
  return s
}`, 'O(n²)', 'O(1)'],
  // ---------------- Go ----------------
  ['go loops', 'golang', `func twoSum(nums []int, target int) []int {
    for i := 0; i < len(nums); i++ {
        for j := i + 1; j < len(nums); j++ {
            if nums[i]+nums[j] == target {
                return []int{i, j}
            }
        }
    }
    return nil
}`, 'O(n²)', 'O(1)'],
  ['go map', 'golang', `func twoSum(nums []int, target int) []int {
    m := make(map[int]int)
    for i, x := range nums {
        if j, ok := m[target-x]; ok {
            return []int{j, i}
        }
        m[x] = i
    }
    return nil
}`, 'O(n)', 'O(n)'],
  // ---------------- Kotlin / Rust / TS ----------------
  ['kotlin loops', 'kotlin', `class Solution {
    fun twoSum(nums: IntArray, target: Int): IntArray {
        for (i in nums.indices) {
            for (j in i + 1 until nums.size) {
                if (nums[i] + nums[j] == target) return intArrayOf(i, j)
            }
        }
        return intArrayOf()
    }
}`, 'O(n²)', 'O(1)'],
  ['rust hash', 'rust', `impl Solution {
    pub fn two_sum(nums: Vec<i32>, target: i32) -> Vec<i32> {
        let mut m = HashMap::new();
        for (i, &x) in nums.iter().enumerate() {
            if let Some(&j) = m.get(&(target - x)) { return vec![j as i32, i as i32]; }
            m.insert(x, i);
        }
        vec![]
    }
}`, 'O(n)', 'O(n)'],
  ['ts sort', 'typescript', `function f(nums: number[]): number {
    nums.sort((a, b) => a - b);
    let s = 0;
    for (const x of nums) s += x;
    return s;
}`, 'O(n log n)', 'O(1)'],
  ['cpp starter empty', 'cpp', `class Solution {
public:
    vector<int> twoSum(vector<int>& nums, int target) {

    }
};`, 'O(1)', 'O(1)'],
];

for (const [name, lang, code, time, space] of cases) {
  test(name, () => {
    const r = t(lang, code);
    if (time) assert.equal(r.time.label, time, `time for ${name}: got ${r.time.label}; items=${JSON.stringify(r.time.items.map((i) => i.cLabel + ' ' + i.label + ' ' + i.detail))}`);
    if (space) assert.equal(r.space.label, space, `space for ${name}: got ${r.space.label}; items=${JSON.stringify(r.space.items.map((i) => i.cLabel + ' ' + i.label))}`);
    assert.ok(Array.isArray(r.warnings));
  });
}

test('grid dfs is polynomial, not exponential', () => {
  const r = t('cpp', cases.find((c) => c[0] === 'cpp grid dfs')[2]);
  assert.ok(!r.time.c.x && !r.time.c.f, 'got ' + r.time.label);
  assert.ok(r.patterns.includes('DFS'));
});

test('warnings: fib exponential, java string ==, debug print, pop(0)', () => {
  assert.ok(t('cpp', cases.find((c) => c[0] === 'cpp fib exp')[2]).warnings.some((w) => w.level === 'error'));
  const j = t('java', cases.find((c) => c[0] === 'java string compare')[2]);
  assert.ok(j.warnings.some((w) => /String compared/.test(w.title)));
  assert.ok(j.warnings.some((w) => /Debug output/.test(w.title)));
  const p = t('python3', cases.find((c) => c[0] === 'py pop0 in loop')[2]);
  assert.ok(p.warnings.some((w) => /pop\(0\)/.test(w.title)), JSON.stringify(p.warnings));
});

test('patterns', () => {
  assert.ok(t('cpp', cases.find((c) => c[0] === 'cpp binary search')[2]).patterns.includes('Binary Search'));
  assert.ok(t('cpp', cases.find((c) => c[0] === 'cpp sliding window')[2]).patterns.includes('Sliding Window'));
  assert.ok(t('cpp', cases.find((c) => c[0] === 'cpp monotonic stack')[2]).patterns.includes('Monotonic Stack'));
  assert.ok(t('python3', cases.find((c) => c[0] === 'py bfs')[2]).patterns.includes('BFS'));
  assert.ok(t('python3', cases.find((c) => c[0] === 'py subsets backtracking')[2]).patterns.includes('Backtracking'));
});

test('constraints parsing', () => {
  const html = `<p>Given...</p><p><strong>Constraints:</strong></p><ul>
  <li><code>2 &lt;= nums.length &lt;= 10<sup>4</sup></code></li>
  <li><code>-10<sup>9</sup> &lt;= nums[i] &lt;= 10<sup>9</sup></code></li>
  <li><code>-10<sup>9</sup> &lt;= target &lt;= 10<sup>9</sup></code></li>
  <li><strong>Only one valid answer exists.</strong></li></ul>
  <p><strong>Follow-up:&nbsp;</strong>Can you come up with an algorithm that is less than <code>O(n<sup>2</sup>)</code> time complexity?</p>`;
  const c = A.parseConstraints(html);
  assert.equal(c.N, 1e4);
  assert.equal(c.valueBound, 1e9);
  const r = t('cpp', cases[0][2], { constraints: c });
  assert.equal(r.verdict.level, 'ok');
  assert.equal(r.verdict.target, 'O(n²)');
  const grid = A.parseConstraints('<p>Constraints:</p><ul><li>m == grid.length</li><li>n == grid[i].length</li><li>1 &lt;= m, n &lt;= 300</li></ul>');
  assert.equal(grid.N, 300);
  assert.ok(grid.isGrid);
  const big = A.parseConstraints('<p>Constraints:</p><ul><li><code>1 &lt;= s.length &lt;= 5 * 10<sup>4</sup></code></li></ul>');
  assert.equal(big.N, 5e4);
  const tree = A.parseConstraints('<p>Constraints:</p><ul><li>The number of nodes in the tree is in the range <code>[0, 10<sup>4</sup>]</code>.</li></ul>');
  assert.equal(tree.N, 1e4);
});

test('fmt', () => {
  assert.equal(A.fmt(A.C(2, 1)), 'O(n² log n)');
  assert.equal(A.fmt(A.C(0.5)), 'O(√n)');
  assert.equal(A.fmt(A.C(1, 0, 2)), 'O(n · 2ⁿ)');
  assert.equal(A.fmtBig(1e9), '10⁹');
  assert.equal(A.fmtBig(5e4), '5·10⁴');
});

test('robust to garbage', () => {
  for (const lang of ['cpp', 'python3', 'java', 'javascript', 'ruby', 'golang', 'rust']) {
    for (const code of ['', '}}}{{{', 'for (', 'def f(:\n  for', '"unterminated', '/* open comment', 'while while while']) {
      const r = t(lang, code);
      assert.ok(r.time.label.startsWith('O('));
    }
  }
});
