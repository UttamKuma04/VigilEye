# Backend interview questions: Python, Django, DRF, SQL

29 Dec 2026 · @uttam

This question bank covers Python, Django, DRF, SQL and general backend, split into Theory, Coding and System design, each with Easy, Medium and Hard questions. It draws on public interview-prep pages, Glassdoor candidate reports and standard interview topics; sources are at the end.

## Python

### Theory

#### Easy

1. What is Python? Is it interpreted or compiled?
2. What are Python’s key features?
3. What are the built-in data types?
4. Mutable vs immutable types, with examples?
5. List vs tuple?
6. List vs set vs dict: when do you use each?
7. What is PEP 8?
8. Why does indentation matter in Python?
9. `is` vs `==`?
10. append() vs extend()?
11. remove() vs pop() vs del?
12. What are `*args` and `**kwargs`?
13. What is a lambda function?
14. List, dict and set comprehensions?
15. break vs continue vs pass?
16. How do try / except / else / finally work?
17. Module vs package? What is `__init__.py` for?
18. What does `if __name__ == "__main__"` do?
19. What is `self`? What is `__init__`?
20. Local vs global variables? `global` vs `nonlocal`?
21. Why use `with` when working with files?
22. How does range() work?
23. String slicing and negative indexing?
24. sorted() vs list.sort()?
25. What are f-strings?
26. What is None?
27. What is a docstring?
28. What is a virtual environment? What are pip and requirements.txt?

#### Medium

1. Shallow copy vs deep copy?
2. What is the mutable default argument trap?
3. Does Python pass by value or by reference?
4. What is a decorator? Why use functools.wraps?
5. Generators and `yield`: generator vs list comprehension?
6. Iterable vs iterator? What do `__iter__` and `__next__` do?
7. What is a closure?
8. What is the LEGB scope rule?
9. staticmethod vs classmethod vs instance method?
10. Types of inheritance, multiple inheritance, MRO and super()?
11. Single vs double underscore (name mangling)?
12. Dunder methods: `__str__` vs `__repr__`, `__eq__`, `__len__`, `__call__`?
13. What is a context manager?
14. map, filter, reduce, zip, enumerate, any, all?
15. What does `raise ... from` do?
16. dataclass vs namedtuple vs a regular class?
17. What does @property do?
18. collections: Counter, defaultdict, deque, OrderedDict?
19. Are dicts ordered? How do dicts and sets use hashing? What can be a dict key?
20. Time complexity of list, dict and set operations?
21. Type hints and the typing module (Optional, Union, generics)?
22. Threading vs multiprocessing? What is the GIL?
23. json vs pickle?
24. unittest vs pytest? Fixtures? Mocking?
25. What is monkey patching? What is duck typing?
26. Keyword-only and positional-only arguments?
27. How does garbage collection work?

#### Hard

1. Why does the GIL exist? How does it affect CPU-bound vs I/O-bound work?
2. What changed with free-threaded Python and with multiprocessing defaults in 3.14?
3. Threading vs multiprocessing vs asyncio: how do you choose?
4. asyncio: event loop, coroutines, tasks, gather?
5. Common asyncio mistakes? How do you avoid blocking the event loop?
6. What are metaclasses, and when would you use one?
7. What are descriptors? How does property work under the hood?
8. `__new__` vs `__init__`?
9. When and why would you use `__slots__`?
10. MRO, C3 linearization and the diamond problem?
11. Memory management: reference counting, generational GC, weakref, finding leaks?
12. Integer caching and string interning?
13. ABCs vs Protocols?
14. Generator send() and throw(); `yield from`?
15. Lock, RLock, Semaphore, Queue: how do you prevent race conditions?
16. functools: lru\_cache, partial, cached\_property?
17. How does the import system work? How do you fix circular imports?
18. How do you profile and optimize Python (cProfile, timeit)?
19. What does the dis module show about bytecode?
20. Packaging: pyproject.toml, wheels, editable installs?

### Coding

#### Easy

1. Reverse a string; check a palindrome.
2. Count vowels in a string.
3. FizzBuzz.
4. Check whether a number is prime.
5. Factorial and Fibonacci (loop and recursion).
6. Remove duplicates from a list, keeping order.
7. Find the max of a list without max().
8. Sum of digits of a number.
9. Count the words in a sentence.
10. Swap two variables without a temp variable.
11. Read a file and count its lines.

#### Medium

1. Two-sum.
2. Check whether two strings are anagrams.
3. Word frequency count.
4. Flatten a nested list.
5. Merge two sorted lists.
6. Find the second largest number.
7. Valid parentheses.
8. Group anagrams.
9. Split a list into chunks of size n.
10. Write a timer or logging decorator.
11. Write a context manager with `__enter__`/`__exit__` and with contextlib.
12. Write a generator that yields Fibonacci numbers.
13. Write a custom exception and raise it.

#### Hard

1. A retry decorator with exponential backoff.
2. An LRU cache from scratch.
3. Flatten a nested dict into dot-separated keys.
4. A rate-limiter decorator.
5. A custom iterator class.
6. A singleton with `__new__` (thread-safe).
7. A decorator that takes arguments.
8. Fetch many URLs concurrently with asyncio.

### System design

#### Easy

1. Design classes for a library management system.
2. Design a BankAccount class with deposit, withdraw and balance checks.
3. Design the data model for a to-do app.

#### Medium

1. Design a parking lot (object-oriented design).
2. Design an in-memory key-value store with TTL.
3. Design a logger with levels and handlers.
4. Design a plugin system.

#### Hard

1. Design a real-time notification service in Python. What constraints do you raise?
2. Design a distributed web scraper with workers and a queue.
3. Design a task scheduler like Celery beat.
4. Design a pipeline that processes millions of rows.

## Django

### Theory

#### Easy

1. What is Django, and what problems does it solve?
2. What is MVT? How is it different from MVC?
3. Project vs app?
4. What do django-admin, manage.py and startapp do?
5. What goes in settings.py? What is INSTALLED\_APPS?
6. What is the ORM, and why use it?
7. What are migrations? makemigrations vs migrate?
8. Function-based vs class-based views?
9. How does URL routing work (path, re\_path, include)?
10. Template language: tags, filters, template inheritance?
11. What is the Django admin?
12. get() vs filter() vs all() vs exclude()?
13. What happens when get() finds nothing or finds several rows?
14. Static files vs media files?
15. Form vs ModelForm?
16. null=True vs blank=True?
17. ForeignKey vs OneToOneField vs ManyToManyField?
18. render() vs redirect() vs HttpResponse?
19. What does get\_object\_or\_404 do?
20. What is the Django shell for?
21. What is CSRF, and what does `{% csrf_token %}` do?
22. What does the model Meta class configure?
23. Common field types; auto\_now vs auto\_now\_add?
24. What are WSGI and ASGI?
25. What does DEBUG=True do, and why turn it off in production?
26. How do you connect Django to PostgreSQL?

#### Medium

1. Walk through the request/response lifecycle.
2. Why are QuerySets lazy? When do they get evaluated?
3. select\_related vs prefetch\_related?
4. What is the N+1 problem?
5. annotate() vs aggregate()?
6. What are F() expressions and Q() objects for?
7. values() vs values\_list() vs only() vs defer()?
8. What does related\_name do? What are the on\_delete options?
9. What is a through model in ManyToMany?
10. Abstract base class vs multi-table vs proxy model inheritance?
11. What is a custom model manager for?
12. How does transaction.atomic work?
13. How does middleware work?
14. What are signals? When do you avoid them? Signals vs overriding save()?
15. Authentication vs authorization? Groups and permissions?
16. AbstractUser vs AbstractBaseUser vs a profile model?
17. Why set a custom user model at the start of a project?
18. How do sessions and cookies work?
19. What caching options does Django have?
20. What are context processors?
21. Generic class-based views and mixins like LoginRequiredMixin?
22. How does Django protect against CSRF, XSS, SQL injection and clickjacking?
23. bulk\_create and update(): what do they skip?
24. get\_or\_create and update\_or\_create?
25. How do you serve static and media files in production?
26. Django vs Flask vs FastAPI?
27. How do you use Django with a React frontend (CORS, CSRF)?

#### Hard

1. transaction.atomic, on\_commit and select\_for\_update: how do they work together?
2. How do you run migrations safely in production?
3. When do you drop down to raw SQL, and how do you do it safely?
4. Indexes in Django models (db\_index, Meta.indexes, partial indexes)?
5. Multiple databases and database routers?
6. Read replicas and connection pooling?
7. The contenttypes framework and generic relations?
8. What is the state of async Django, and what are its limits?
9. Middleware vs view decorator vs mixin: when do you use each?
10. Cache invalidation strategies?
11. Celery in production: retries, idempotency, task acks, poison messages?
12. Your production security checklist (HTTPS, HSTS, secrets, check --deploy)?
13. How do you upgrade from Django 4.2 to 5.2 LTS?
14. What Django gotchas do experienced developers watch for?

### Coding

#### Easy

1. Write a Post model with an author ForeignKey and timestamps.
2. Write a function view that returns JSON.
3. Write a URL pattern with a path converter (`<int:pk>`).
4. Write a ModelForm and a view that saves it.
5. Write a template that loops over posts and uses a filter.
6. Register a model in the admin with list\_display and search\_fields.
7. Query the posts published in the last 7 days.

#### Medium

1. Fix the N+1 queries in a loop that prints each post’s author.
2. Count posts per author with annotate().
3. Write an OR query with Q objects.
4. Increment a view counter safely with F().
5. Write a middleware that logs how long each request takes.
6. Write a custom manager that returns only published posts.
7. Write a signal that creates a Profile when a User is created.
8. Write a ListView with pagination.
9. Write a data migration with RunPython.
10. Write a custom management command.
11. Write a file upload view.
12. Write tests for a view with TestCase and Client.

#### Hard

1. Stop overselling when two users buy the last item at once (select\_for\_update).
2. Add a NOT NULL column to a huge table with no downtime.
3. Implement soft delete with a custom manager and queryset.
4. Write a custom model field or custom lookup.
5. Update a million rows in batches without locking the table.
6. Enqueue a Celery task only after the transaction commits (on\_commit).
7. Write an async view that calls two external APIs at once.

### System design

#### Easy

1. Design the models for a blog (users, posts, comments, tags).
2. Design the models for a library app.
3. Design a to-do app with user login.

#### Medium

1. Design the models for an e-commerce store (products, variants, orders, payments).
2. Design a URL shortener in Django.
3. Design file upload and background processing with Celery.
4. Design settings and secrets for dev, staging and production.
5. Design a background job setup with Celery and Redis.

#### Hard

1. An order list with 100,000 rows takes 6 seconds. What do you check?
2. A page is slow in production. How do you diagnose it?
3. How would you build a multi-tenant SaaS (shared schema vs schema per tenant)?
4. How do you scale Django horizontally?
5. What does a production stack look like (Nginx, Gunicorn/Uvicorn, Postgres, Redis, Docker)?
6. How do you design a service layer in a large Django codebase?
7. How do you implement audit logging?
8. Design an uptime monitoring service with Django and Celery.

## Django REST Framework (DRF)

### Theory

#### Easy

1. What is DRF, and why use it over plain Django views?
2. What is REST? What are its constraints?
3. What is a serializer? Serializer vs ModelSerializer?
4. What do serialization and deserialization mean?
5. What does is\_valid() do, and what are validated\_data and errors?
6. What is APIView? What does @api\_view do?
7. What are Request and Response in DRF?
8. Which HTTP methods map to list, create, retrieve, update, partial\_update and destroy?
9. PUT vs PATCH?
10. What is the browsable API?
11. How do you return status codes (status.HTTP\_201\_CREATED)?
12. What is a ViewSet? What is a router?
13. Which authentication and permission classes come with DRF?
14. What is the REST\_FRAMEWORK settings dict?
15. What are read\_only and write\_only fields?

#### Medium

1. APIView vs GenericAPIView vs ViewSet vs ModelViewSet?
2. What are mixins (ListModelMixin, CreateModelMixin...)?
3. DefaultRouter vs SimpleRouter? What does @action do?
4. Field-level vs object-level validation?
5. PrimaryKeyRelatedField vs StringRelatedField vs SlugRelatedField vs HyperlinkedRelatedField?
6. What do get\_queryset(), get\_serializer\_class() and perform\_create() do?
7. Token authentication vs JWT? Access and refresh tokens?
8. Session auth vs JWT: what are the trade-offs?
9. has\_permission vs has\_object\_permission?
10. PageNumberPagination vs LimitOffsetPagination vs CursorPagination?
11. Filtering, search and ordering backends?
12. Throttling classes: AnonRateThrottle, UserRateThrottle, ScopedRateThrottle?
13. API versioning options (URL, namespace, header, query param)?
14. Parsers, renderers and content negotiation?
15. How do you document APIs (drf-spectacular, OpenAPI, Swagger)?
16. CORS with django-cors-headers?

#### Hard

1. Why are ModelSerializers slow on large payloads, and how do you speed them up?
2. JWT security: revocation, blacklisting, token rotation, client storage?
3. Optimistic vs pessimistic locking for concurrent updates (ETags, select\_for\_update)?
4. When should you not use ViewSets and routers?
5. DRF vs Django Ninja vs FastAPI for a new API?
6. Common serializer pitfalls experienced teams hit?
7. HATEOAS and hyperlinked APIs?

### Coding

#### Easy

1. Write a ModelSerializer for a Product model.
2. Write a ListCreateAPIView for products.
3. Write a ModelViewSet and register it with a router.
4. Turn on token authentication for one view.
5. Turn on global pagination in settings.

#### Medium

1. Add field-level and object-level validation to a serializer.
2. Write a custom validator.
3. Add a computed field with SerializerMethodField.
4. Write a nested serializer that supports writes (override create() and update()).
5. Pass the request to a serializer through context.
6. Write a custom permission: only the owner can edit.
7. Add JWT login and refresh with SimpleJWT.
8. Add filtering, search and ordering with django-filter.
9. Add a custom @action route to a ViewSet.
10. Write a custom exception handler.
11. Write an image upload endpoint with MultiPartParser.
12. Write API tests with APIClient and APITestCase.

#### Hard

1. Remove N+1 queries from nested serializers.
2. Write a custom authentication class (API key or HMAC signature).
3. Write a bulk create endpoint that validates many objects.
4. Write an idempotent POST endpoint with idempotency keys.
5. Write a Redis-backed throttle that works across several servers.
6. Cache an API response and invalidate it on update.
7. Return 202 for a long task and process it with Celery.

### System design

#### Easy

1. Design the REST endpoints for a blog API.
2. Design the URLs and methods for a to-do API.

#### Medium

1. Design the API for an e-commerce cart and checkout.
2. Design an auth flow with JWT access and refresh tokens.
3. Design API versioning for a mobile app with old clients.

#### Hard

1. A DRF list endpoint is slow in production. How do you debug it?
2. Design object-level permissions at scale.
3. Design a multi-tenant API that scopes every queryset to the tenant.
4. Design webhooks you can send and receive safely.
5. Design a rate-limited, paginated, versioned public API end to end.
6. How do you version an API without breaking clients?

## SQL

### Theory

#### Easy

1. What is SQL? What is an RDBMS?
2. DDL vs DML vs DCL vs TCL vs DQL?
3. Primary key vs foreign key vs unique key?
4. What is a candidate key? A composite key?
5. What constraints exist (NOT NULL, UNIQUE, CHECK, DEFAULT)?
6. DELETE vs TRUNCATE vs DROP?
7. WHERE vs HAVING?
8. In what order does a query run (FROM, WHERE, GROUP BY, HAVING, SELECT, ORDER BY)?
9. CHAR vs VARCHAR?
10. INNER, LEFT, RIGHT and FULL OUTER joins?
11. What is a self-join? A cross join?
12. UNION vs UNION ALL?
13. What are aggregate functions?
14. COUNT(\*) vs COUNT(column) vs COUNT(DISTINCT column)?
15. How does NULL behave in comparisons? IS NULL vs = NULL?
16. What do COALESCE and NULLIF do?
17. DISTINCT vs GROUP BY?
18. What do LIKE, IN and BETWEEN do?
19. What is a view? What is an index?
20. What is normalization (1NF, 2NF, 3NF)?
21. What are ACID properties?

#### Medium

1. What is a subquery? What is a correlated subquery?
2. EXISTS vs IN? NOT EXISTS vs NOT IN with NULLs?
3. CTE vs subquery vs temp table?
4. Window functions vs GROUP BY? PARTITION BY vs GROUP BY?
5. ROW\_NUMBER vs RANK vs DENSE\_RANK?
6. Clustered vs non-clustered index?
7. Composite indexes and column order?
8. When does an index help, and when does it hurt? What is a covering index?
9. Views vs materialized views?
10. Stored procedures vs functions? What are triggers?
11. What is denormalization, and when do you use it?
12. Isolation levels and dirty, non-repeatable and phantom reads?
13. What is a deadlock, and how do you prevent it?
14. How do joins cause double-counting?
15. What is SQL injection, and how do parameterized queries stop it?

#### Hard

1. How do you read EXPLAIN / EXPLAIN ANALYZE output?
2. Seq scan vs index scan vs bitmap scan?
3. B-tree vs hash vs GIN vs GiST indexes (PostgreSQL)?
4. Partial and expression indexes?
5. What is MVCC? Why does PostgreSQL need VACUUM?
6. SELECT ... FOR UPDATE, SKIP LOCKED and NOWAIT?
7. Optimistic vs pessimistic locking?
8. ROWS vs RANGE in window frames?
9. Why can’t ROW\_NUMBER go in a WHERE clause?
10. What does NTILE do?
11. OLTP vs OLAP?
12. SQL vs NoSQL: when do you pick each?

### Coding (queries)

#### Easy

1. Employees with salary above a given value.
2. Count of employees per department.
3. Find duplicate emails.
4. Second-highest salary.
5. Employees whose name starts with “A”.
6. Orders placed in the last 30 days.
7. Join employees with their department names.

#### Medium

1. Top 3 salaries per department.
2. Nth-highest salary.
3. Rows in table A with no match in table B.
4. Customers who never placed an order.
5. Running total of daily revenue.
6. Day-over-day change with LAG.
7. Each row as a percent of its category total.
8. Delete duplicate rows but keep one.
9. Employees who earn more than their manager.
10. Departments with more than 5 employees.
11. Monthly revenue with CASE WHEN by category.

#### Hard

1. Numbers that appear at least three times in a row.
2. Day-7 user retention.
3. Rolling 7-day active users.
4. Click-through rate by day.
5. Compute a median.
6. Missing dates in a daily series.
7. Longest streak of consecutive login days per user.
8. Pivot rows into columns.
9. An org chart with a recursive CTE.
10. Rewrite a slow query and show the EXPLAIN plan before and after.

### System design (schema and scale)

#### Easy

1. Design the tables for a library (books, members, loans).
2. Design the tables for a blog (users, posts, comments, tags).

#### Medium

1. Design the schema for an e-commerce store (products, orders, order items, payments).
2. Design the schema for a hotel booking system.
3. Which indexes would you add for a given set of queries?
4. How do you paginate large tables (OFFSET vs keyset pagination)?

#### Hard

1. How do you optimize a slow query step by step?
2. How do you run a schema migration on a huge table with no downtime?
3. Table partitioning: range, list and hash?
4. Sharding vs replication? Read replicas and replication lag?
5. Connection pooling with PgBouncer?
6. Design the storage for time-series monitoring data.

## General backend

### Theory

#### Easy

1. What is a REST API?
2. What are the HTTP methods (GET, POST, PUT, PATCH, DELETE)?
3. Which HTTP methods are safe, and which are idempotent?
4. Common status codes: 200, 201, 204, 301, 400, 401, 403, 404, 409, 429, 500, 502, 503?
5. 401 vs 403?
6. What happens when you type a URL in the browser?
7. HTTP vs HTTPS? What does TLS do?
8. What are headers, cookies and sessions?
9. Authentication vs authorization?
10. What is CORS?
11. Framework vs library?
12. SQL vs NoSQL databases?
13. What is caching, and why use it?
14. Synchronous vs asynchronous processing?
15. Why keep secrets in environment variables?
16. What is Git? merge vs rebase?
17. What is Docker? Image vs container?
18. Monolith vs microservices?

#### Medium

1. REST vs GraphQL vs gRPC?
2. Stateless APIs: why do they scale better?
3. JWT vs session vs OAuth2: how does each work?
4. Password hashing vs encryption (bcrypt, argon2)?
5. Rate limiting algorithms: token bucket, leaky bucket, sliding window?
6. Redis use cases: cache, sessions, queues, locks, rate limits?
7. Cache-aside vs write-through vs write-back? TTL and LRU eviction?
8. Message queues: Celery, RabbitMQ, Kafka? When do you need one?
9. What is idempotency, and why does it matter for retries?
10. Multithreading vs multiprocessing vs concurrency? Deadlocks?
11. Logging, metrics and tracing: what do you monitor?
12. Unit vs integration vs end-to-end tests?
13. What does a CI/CD pipeline do?
14. Load balancers: L4 vs L7?
15. Why put Nginx in front of Gunicorn?
16. Webhooks vs polling vs WebSockets vs SSE?
17. Which OWASP Top 10 risks apply to APIs?

#### Hard

1. CAP theorem and consistency models (strong vs eventual)?
2. Horizontal vs vertical scaling? Sharding strategies?
3. Distributed locks (Redis Redlock) and their problems?
4. Two-phase commit vs the saga pattern?
5. The outbox pattern and exactly-once processing?
6. Circuit breakers, timeouts, retries with backoff and jitter?
7. Cache stampede and thundering herd?
8. Event-driven architecture vs request/response?
9. Blue-green vs canary vs rolling deployments?
10. How do you secure service-to-service communication?

### Coding

#### Easy

1. Build a CRUD API for one resource.
2. Call an external API and handle errors and timeouts.
3. Write a Dockerfile for a Python web app.

#### Medium

1. Build a JSON response by combining two APIs.
2. A URL shortener library: shorten\_url and get\_original\_url.
3. A balance transfer service, with tests.
4. A token-bucket rate limiter.
5. Refactor a big function into smaller ones.
6. A simple custom logger.

#### Hard

1. A distributed lock with Redis.
2. A retry wrapper with backoff, jitter and a circuit breaker.
3. A worker that processes a queue with retries and a dead-letter queue.
4. A webhook receiver that verifies signatures and handles duplicates.

### System design

#### Easy

1. Design a bookstore API.
2. Design a URL shortener (single server).
3. Design a contact form that sends email in the background.

#### Medium

1. Design a notification service (email, SMS, push).
2. Design a caching layer for a slow API.
3. Design a file upload service with S3.
4. Design an authentication service with JWT and refresh tokens.

#### Hard

1. Design a URL shortener at scale.
2. Design a rate limiter for a distributed API.
3. Design a hotel booking service that relies on a legacy third-party API.
4. Design an e-commerce checkout that never oversells.
5. Design an uptime monitoring system.
6. Design a job queue with retries and dead-letter handling.
7. Design a chat or real-time messaging service.
8. Design a news feed.
9. How do you find and fix a memory leak or CPU spike in production?
10. How do you handle API backward compatibility?
11. How would you migrate a monolith to services?

## Sources

- [Hyring: Top 60 Django Interview Questions](https://hyring.com/jobseeker-toolkit/interview-questions/technical/django)
- [Weekday: Django Interview Questions 2026](https://www.weekday.works/post/django-interview-questions)
- [GoLinuxCloud: Django interview questions for experienced developers](https://www.golinuxcloud.com/django-interview-questions-experienced/)
- [GoLinuxCloud: Python developer interview questions](https://www.golinuxcloud.com/python-developer-interview-questions/)
- [GoLinuxCloud: SQL technical interview questions](https://www.golinuxcloud.com/sql-technical-interview-questions/)
- [InterviewPrep: Django REST Framework interview questions](https://interviewprep.org/django-rest-framework-interview-questions/)
- Glassdoor: Python backend developer and engineer interview reports
