// Study plan, copied from her sheet (26 weeks from Mon 28 Dec 2026).
// Fields: maths | cs | project | finance | explain | practice | books
const WEEKS_RAW = `STAT 110 lectures 1-4 + problem set|C++ basics and STL|Zetamac daily|Markets reading, 15 min daily (every week from now)|Independent vs mutually exclusive|Bank Q1-5|Green Book ch 1 (p1-2). Joshi Q8.1-8.3
STAT 110 lectures 5-8 + problem set|OOP: classes, objects, constructors|10 BrainStellar easy|Python, NumPy basics|Conditional probability and Bayes|Bank Q6, 9, 13. PB Q3, 4|Joshi Q8.4-8.6
STAT 110 lectures 9-12 + problem set|OOP: inheritance, polymorphism|10 BrainStellar easy|Udemy Python: functions and collections|Expectation, variance and a bet|Bank Q7, 8, 10, 11. PB Q1, 2|Joshi Q8.7-8.9
STAT 110 lectures 13-16 + problem set|OOP: abstraction, virtual functions|Zetamac target 40|SQL basics: select, where, group by|Binomial, Poisson, uniform, exponential, normal|Bank Q12, 15, 17. PB Q15, 16|Joshi Q8.10-8.13
STAT 110 lectures 17-21|C++: pointers, references, memory|Python: collections, OOP (Udemy)|pandas practice on stock prices|Moment generating functions, log-normal|Bank Q14, 16. PB Q9|Joshi Q8.14-8.16
STAT 110 lectures 22-25|C++: smart pointers, move semantics|NumPy and pandas (Udemy)|Udemy quant finance: returns and risk|Covariance, correlation, correlation vs causation|Bank Q18, 20. PB Q7, 13|Joshi Q8.17-8.19
STAT 110 lectures 26-30|OOP interview questions|10 BrainStellar medium|Udemy quant finance: market microstructure|Law of large numbers, central limit theorem|Bank Q19. PB Q5, 6|Joshi C++ Q7.1-7.12
STAT 110 lectures 31-34|C++ and OOP revision|Zetamac target 45|Order book and order types|Markov chains|PB Q12, 14. Redo missed Bank Q1-20|Joshi C++ Q7.13-7.24
Green Book ch 1-2|OS: processes and threads|10 BrainStellar medium|Linear algebra: applied revision|Vectors as data, matrices as transformations|Bank Q36-39. PB coding Q1-2, PB Q10|Green Book 2.1-2.4 (p3-17)
Green Book ch 2: finish|OS: CPU scheduling|Udemy econometrics: distributions|Wasserman ch 9: estimation, MLE|Eigenvalues, eigenvectors, PCA|Bank Q21, 61-63|Green Book 2.5-2.9 (p17-31). Wasserman ch 9, 3 exercises
Green Book ch 4: counting, conditional probability|OS: synchronisation, mutex, semaphore|10 BrainStellar medium|Wasserman ch 10: hypothesis tests, p-values|p-values, Type I and II errors|Bank Q30. PB Q11|Green Book 4.1-4.3 (p59-86). Wasserman ch 10, 3 exercises
Green Book ch 4: discrete and continuous variables|OS: deadlocks|QuantGuide: 10 probability|Wasserman ch 11: Bayesian inference, MAP|MLE vs MAP|Bank Q22, 24. PB Q8|Green Book 4.4 (p86-92). Wasserman ch 11, 3 exercises
Green Book ch 4: expected value|OS: memory, paging, virtual memory|Udemy econometrics: hypothesis testing|Wasserman ch 13: linear regression|Singular matrix, rank, collinearity|Bank Q34|Green Book 4.5 (p92-99). Wasserman ch 13, 3 exercises
Green Book ch 4: order statistics and redo|OS interview questions|QuantGuide: 10 statistics|ML: bias-variance, cross-validation|Pseudo-inverse, regularisation, condition number|Bank Q23, 33|Green Book 4.6 (p99-105)
Joshi ch 3: probability|DBMS: ER model, keys, normalisation|Backtester: read her guide, load data|ML: regularised regression|Derivatives, partial derivatives, chain rule|Bank Q26-28. PB QM1|Joshi Q3.1-3.10
Joshi ch 3: probability|SQL: joins, group by (LeetCode SQL 50)|Backtester: simple strategy runs|ML: random forests|Gradient descent, convex vs non-convex|Bank Q25. PB QM2|Joshi Q3.11-3.20
Udemy econometrics: regression|DBMS: transactions, ACID, indexing|Backtester: order matching|Options basics: calls, puts, payoffs|Lagrange multipliers|Bank Q31, 32|Joshi Q3.21-3.30. Hull ch 9-10 (from p194)
Green Book ch 7: algorithms|SQL 50: finish|Backtester: slippage model|Greeks: Hull's Greeks chapter|Taylor series and the Greeks|Bank Q51, 53|Green Book 7.1-7.2 (p171-184). Hull ch 18
Exam week: Zetamac only|College exams|Rest|||Bank Q52, 54, 57|
Exam week: Zetamac only|College exams|Rest||||
Green Book ch 5: Markov chains, random walks|Networks: OSI, TCP, UDP|Backtester: tests. Start 2 mocks a week|Black-Scholes and its assumptions|Newton's method, implied volatility||Green Book 5.1-5.2 (p105-121). Hull ch 14 (from p299)
Green Book ch 3: calculus, linear algebra|Networks: HTTP, DNS, sockets|Backtester: speed up with Numba. 2 mocks|Backtesting and lookahead bias|Cholesky decomposition|Bank Q55, 56, 58|Green Book 3.1-3.6 (p33-58). Hull ch 11-12 (from p234)
Green Book ch 6 (finance). QuantGuide timed sets|Django: basic app and API|Backtester: README, publish. 2 mocks|Interview Query: SQL, Python, stats|Random walks, Brownian motion|Bank Q29, 35. PB QM3, QM4|Green Book 6.1-6.2 (p137-158) and 5.3 (p121-129)
Mark Joshi: probability questions|Django: debug and add a feature|Write resume. 2 mocks|Mark Joshi: options questions|Ito's lemma, basic idea only|Bank Q40-46. PB coding Q3-6|Joshi Q3.31-3.43 and Q2.1-2.15. Hull ch 13
Redo weak Green Book questions|OS and DBMS revision|2 mocks, 5 STAR stories|Research D.E. Shaw and Goldman formats|Mean reversion, jump-diffusion|Bank Q47-50, 59, 60 (in Q59, the extra hedge SELLS shares)|Joshi Q2.16-2.30. Hull ch 19
Timed probability test|OOP and networks revision|2 mocks, Zetamac 60+|Score yourself on the roadmap scorecard|Redo every item you couldn't explain|Bank Q64-70. Prepare one long and one short stock pitch|Joshi ch 10, top ten questions. Redo marked ones`;
const PLAN_START = '2026-12-28'; // a Monday, local date
const EXAM_WEEKS = [19, 20];
const WEEKS = WEEKS_RAW.split('\n').map((r, i) => {
  const [maths, cs, project, finance, explain, practice, books] = r.split('|');
  return { week: i + 1, exam: EXAM_WEEKS.includes(i + 1), maths, cs, project, finance, explain, practice, books };
});
// DSA: one line per week+topic. "*" = already done in her sheet, "!" = she marked it as needing help.
const DSA_RAW = `1#Arrays#E*Two Sum;E*Contains Duplicate;E Best Time to Buy and Sell Stock;E*Move Zeroes;E*Remove Duplicates from Sorted Array;E*Majority Element;E*Missing Number;M Maximum Subarray;M*Rotate Array
1#Hashing#E*Valid Anagram
2#Two pointers#E*Valid Palindrome;E*Reverse String;E Merge Sorted Array;M Two Sum II;M 3Sum;M Container With Most Water
2#Strings#E!Longest Common Prefix;E!Isomorphic Strings;E*First Unique Character in a String;E*Ransom Note
2#Hashing#M Group Anagrams
3#Prefix sum#E Range Sum Query - Immutable;E Find Pivot Index;M Subarray Sum Equals K;M Product of Array Except Self
3#Sliding window#M Longest Substring Without Repeating Characters;M Longest Repeating Character Replacement;M Permutation in String
3#Hashing#M Top K Frequent Elements;M Longest Consecutive Sequence
3#Two pointers#M Sort Colors
4#Binary search#E*Binary Search;E*Search Insert Position;E*First Bad Version;M Find First and Last Position of Element in Sorted Array;M Search in Rotated Sorted Array;M Find Minimum in Rotated Sorted Array;M Koko Eating Bananas
4#Recursion#E!Fibonacci Number;M Pow(x, n);M Subsets;M Permutations
5#Linked list#E!Reverse Linked List;E Merge Two Sorted Lists;E Linked List Cycle;E Middle of the Linked List;E Palindrome Linked List;M Remove Nth Node From End of List;M Add Two Numbers;M Linked List Cycle II;M Reorder List;M Copy List with Random Pointer
6#Stack#E Valid Parentheses;M Min Stack;M Evaluate Reverse Polish Notation;M Decode String;M Asteroid Collision
6#Queue#E Implement Queue using Stacks
6#Monotonic stack#E Next Greater Element I;M Daily Temperatures;H Largest Rectangle in Histogram
6#Design#M LRU Cache
7#Binary search#E Sqrt(x);M Search a 2D Matrix;M Find Peak Element;M Capacity To Ship Packages Within D Days;M Time Based Key-Value Store;H Median of Two Sorted Arrays
7#Sorting#M Sort an Array;M Merge Intervals;M Largest Number
8#Trees#E Maximum Depth of Binary Tree;E Invert Binary Tree;E Same Tree;E Symmetric Tree;E Binary Tree Inorder Traversal;E Diameter of Binary Tree;E Balanced Binary Tree;E Subtree of Another Tree;M Binary Tree Level Order Traversal
9#Trees#M Binary Tree Right Side View;M Count Good Nodes in Binary Tree;M Binary Tree Zigzag Level Order Traversal;M Lowest Common Ancestor of a Binary Tree;M Construct Binary Tree from Preorder and Inorder Traversal;M Path Sum III;H Binary Tree Maximum Path Sum;H Serialize and Deserialize Binary Tree
10#BST#E Search in a Binary Search Tree;M Validate Binary Search Tree;M Kth Smallest Element in a BST;M Delete Node in a BST;M Lowest Common Ancestor of a Binary Search Tree
10#Heap#E Kth Largest Element in a Stream;E Last Stone Weight;M Kth Largest Element in an Array;M K Closest Points to Origin
11#Heap#M Task Scheduler;M Reorganize String;H Find Median from Data Stream;H Merge k Sorted Lists
11#Intervals#M Insert Interval;M Non-overlapping Intervals;M Minimum Number of Arrows to Burst Balloons
11#Deque#H Sliding Window Maximum
12#Backtracking#M Combination Sum;M Combination Sum II;M Subsets II;M Letter Combinations of a Phone Number;M Generate Parentheses;M Palindrome Partitioning;M Word Search;H N-Queens
13#Greedy#E Assign Cookies;E Lemonade Change;M Jump Game;M Jump Game II;M Gas Station;M Hand of Straights;M Partition Labels;H Candy
14#Bits#E*Single Number;E*Number of 1 Bits;E*Counting Bits;M Sum of Two Integers;M Single Number III
14#Trie#M Implement Trie (Prefix Tree);M Design Add and Search Words Data Structure;M Maximum XOR of Two Numbers in an Array;H Word Search II
15#Graphs#E Flood Fill;M Number of Islands;M Max Area of Island;M Clone Graph
15#BFS#M Rotting Oranges;M 01 Matrix
15#DFS#M Surrounded Regions;M Pacific Atlantic Water Flow
16#Topological sort#M Course Schedule;M Course Schedule II
16#DSU#M Number of Provinces;M Redundant Connection;M Accounts Merge
16#Graphs#M Is Graph Bipartite?
16#BFS#M Open the Lock;H Word Ladder
17#Shortest path#M Network Delay Time;M Path With Minimum Effort;M Cheapest Flights Within K Stops;M Find the City With the Smallest Number of Neighbors at a Threshold Distance;H Swim in Rising Water
17#Spanning tree#M Min Cost to Connect All Points
17#Graphs#M Evaluate Division;H Critical Connections in a Network
18#DP#E Climbing Stairs;E Min Cost Climbing Stairs;M House Robber;M House Robber II;M Coin Change;M Decode Ways;M Unique Paths;M Minimum Path Sum
19#Redo#M Redo: marked problems from arrays and strings;M Redo: marked problems from trees
20#Redo#M Redo: marked problems from graphs;M Redo: marked problems from DP
21#DP#M Longest Increasing Subsequence;M Longest Common Subsequence;M Partition Equal Subset Sum;M Target Sum;M Coin Change II;M Word Break;M Maximum Product Subarray;M Longest Palindromic Substring;M Triangle;M Maximal Square
22#DP#M Perfect Squares;M Integer Break;M Palindromic Substrings;M Longest Palindromic Subsequence;M Best Time to Buy and Sell Stock with Cooldown;M Edit Distance;M Interleaving String;M Out of Boundary Paths
22#Probability DP#M Knight Probability in Chessboard;M New 21 Game
23#DP#M Ones and Zeroes;M Delete and Earn;H Longest Increasing Path in a Matrix;H Best Time to Buy and Sell Stock III;H Distinct Subsequences;M House Robber III;H Burst Balloons
23#Game DP#M Stone Game II;M Predict the Winner
24#Segment tree#M Range Sum Query - Mutable
24#Fenwick tree#H Count of Smaller Numbers After Self
24#Merge sort#H Reverse Pairs
24#Two pointers#H Trapping Rain Water
24#Sliding window#H Minimum Window Substring
24#Arrays#H First Missing Positive
24#Stack#H Longest Valid Parentheses
24#Graphs#M Find Eventual Safe States
25#Linked list#H Reverse Nodes in k-Group
25#Binary search#H Split Array Largest Sum
25#DP#H Regular Expression Matching;H Maximum Profit in Job Scheduling
25#Design#H LFU Cache
25#Stack#H Basic Calculator
25#BFS#H Shortest Path in a Grid with Obstacles Elimination
25#Heap#H IPO
26#Mock#M Mock: 3 unseen mediums in 90 minutes;H Mock: 2 unseen hards in 90 minutes
26#Revision#M Redo every problem still marked Needed help`;
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const DSA = DSA_RAW.split('\n').flatMap(l => {
  const [w, topic, items] = l.split('#');
  return items.split(';').map(x => ({ id: slug(x.slice(2)), week: +w, topic, level: x[0], name: x.slice(2), done: x[1] !== ' ', help: x[1] === '!' }));
});
// Where to study: topic | study from | practise from
const RESOURCES = `Probability|STAT 110 + Blitzstein & Hwang, Introduction to Probability|STAT 110 problem sets, BrainStellar
Quant puzzles|Green Book (Xinfeng Zhou)|Joshi, QuantGuide, Heard on the Street
Statistics|Wasserman, All of Statistics. Udemy econometrics|QuantGuide statistics
DSA|Striver's A2Z sheet or videos|DSA list, LeetCode contests
C++ and OOP|learncpp.com|GeeksforGeeks OOP interview questions
OS|Gate Smashers (YouTube), OSTEP book (free)|GeeksforGeeks OS interview questions
DBMS and SQL|Gate Smashers (YouTube)|LeetCode SQL 50
Networks|Gate Smashers (YouTube)|GeeksforGeeks networks interview questions
Django|Official Django tutorial|Build and break a small app
Mental maths|Zetamac|Zetamac daily
Options (after June)|Hull, Greeks chapters|Mark Joshi's book
Interview reports|QuantNet forums|Read reports on your target firms`.split('\n').map(r => { const [topic, study, practise] = r.split('|'); return { topic, study, practise }; });
globalThis.PLAN = { WEEKS, DSA, RESOURCES, PLAN_START, EXAM_WEEKS };
