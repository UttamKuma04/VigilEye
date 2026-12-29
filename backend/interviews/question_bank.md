# Backend interview questions: Python, Django, DRF, SQL

29 Dec 2026 · @uttam

This question bank covers Python, Django, DRF, SQL and general backend, split into Theory, Coding and System design, each with Easy, Medium and Hard questions. Every entry is a complete question, because the interviewer reads it aloud. It draws on public interview-prep pages, Glassdoor candidate reports and standard interview topics; sources are at the end.

## Python

### Theory

#### Easy

1. What is Python, and is it an interpreted or a compiled language?
2. What are the key features of Python?
3. What are the built-in data types in Python?
4. What is the difference between mutable and immutable types in Python, and can you give examples of each?
5. What is the difference between a list and a tuple in Python?
6. When would you use a list, a set or a dictionary in Python?
7. What is PEP 8, and why do teams follow it?
8. Why does indentation matter in Python?
9. What is the difference between `is` and `==` in Python?
10. What is the difference between `append()` and `extend()` on a Python list?
11. What is the difference between `remove()`, `pop()` and `del` when you take items out of a list?
12. What are `*args` and `**kwargs`, and when would you use them?
13. What is a lambda function in Python, and when is it useful?
14. What are list, dictionary and set comprehensions, and why would you use them instead of a loop?
15. What is the difference between `break`, `continue` and `pass`?
16. How do `try`, `except`, `else` and `finally` work together in Python?
17. What is the difference between a module and a package, and what is `__init__.py` for?
18. What does the line `if __name__ == "__main__"` do in a Python script?
19. What is `self` in a Python class, and what does `__init__` do?
20. What is the difference between local and global variables, and when do you need `global` or `nonlocal`?
21. Why should you use a `with` statement when you work with files?
22. How does `range()` work in Python?
23. How do slicing and negative indexing work on a Python string?
24. What is the difference between `sorted()` and `list.sort()`?
25. What are f-strings, and why would you use them?
26. What is `None` in Python, and how should you check for it?
27. What is a docstring, and where do you write one?
28. What is a virtual environment, and what are `pip` and `requirements.txt` used for?

#### Medium

1. What is the difference between a shallow copy and a deep copy in Python?
2. What goes wrong when you use a mutable default argument, and how do you avoid it?
3. Does Python pass arguments by value or by reference?
4. What is a decorator, and why should you use `functools.wraps` when you write one?
5. How does a generator work with `yield`, and when would you choose one over a list comprehension?
6. What is the difference between an iterable and an iterator, and what do `__iter__` and `__next__` do?
7. What is a closure in Python, and where would you use one?
8. What is the LEGB rule, and how does Python use it to look up a name?
9. What is the difference between a static method, a class method and an instance method?
10. How does Python handle multiple inheritance, and what part do the method resolution order and `super()` play?
11. What is the difference between a single and a double leading underscore in a Python name?
12. What do the special methods `__str__`, `__repr__`, `__eq__`, `__len__` and `__call__` do?
13. What is a context manager, and what problem does it solve?
14. What do `map`, `filter`, `zip`, `enumerate`, `any` and `all` do, and when would you use them?
15. What does `raise ... from` do, and why is it useful when you handle errors?
16. How do you choose between a dataclass, a named tuple and a regular class?
17. What does the `@property` decorator do, and when would you use it?
18. What are `Counter`, `defaultdict`, `deque` and `OrderedDict` from the `collections` module good for?
19. How do dictionaries and sets use hashing, and what can be used as a dictionary key?
20. What is the time complexity of the common operations on lists, dictionaries and sets?
21. What are type hints, and how do you use `Optional`, `Union` and generics from the `typing` module?
22. What is the difference between threading and multiprocessing in Python, and how does the GIL affect them?
23. What is the difference between `json` and `pickle`, and when is `pickle` unsafe?
24. How do `unittest` and `pytest` compare, and what are fixtures and mocks used for?
25. What do monkey patching and duck typing mean in Python?
26. What are keyword-only and positional-only arguments, and why would you use them?
27. How does garbage collection work in Python?

#### Hard

1. Why does the GIL exist, and how does it affect CPU-bound and I/O-bound work?
2. What changes with free-threaded Python, and what happened to the multiprocessing defaults in Python 3.14?
3. How do you choose between threading, multiprocessing and `asyncio` for a given problem?
4. How do the event loop, coroutines, tasks and `gather` work together in `asyncio`?
5. What mistakes do people often make with `asyncio`, and how do you avoid blocking the event loop?
6. What are metaclasses, and when would you actually use one?
7. What are descriptors, and how does `property` use them under the hood?
8. What is the difference between `__new__` and `__init__`, and when would you override `__new__`?
9. When and why would you use `__slots__` in a class?
10. How does C3 linearization decide the method resolution order, and how does it solve the diamond problem?
11. How do reference counting and the generational garbage collector manage memory, and how would you find a memory leak?
12. What are integer caching and string interning, and how can they surprise you?
13. What is the difference between abstract base classes and protocols, and when would you choose each?
14. What do `send()`, `throw()` and `yield from` do in a generator?
15. How do you prevent race conditions in Python, and when would you use a `Lock`, `RLock`, `Semaphore` or `Queue`?
16. What do `lru_cache`, `partial` and `cached_property` from `functools` do, and what should you watch out for?
17. How does the Python import system work, and how do you fix a circular import?
18. How do you profile a slow Python program, and how do you decide what to optimize?
19. What does the `dis` module show you, and when is looking at bytecode useful?
20. How is a modern Python project packaged, and what are `pyproject.toml`, wheels and editable installs for?

### Coding

#### Easy

1. How would you write one function that reverses a string and another that checks whether a string is a palindrome?
2. How would you write a function that counts the vowels in a string?
3. How would you write FizzBuzz for the numbers from 1 to n?
4. How would you write a function that checks whether a number is prime?
5. How would you write factorial and Fibonacci functions, first with a loop and then with recursion?
6. How would you remove duplicates from a list while keeping the original order?
7. How would you find the largest number in a list without using `max()`?
8. How would you write a function that returns the sum of the digits of a number?
9. How would you write a function that counts the words in a sentence?
10. How would you swap two variables without using a temporary variable?
11. How would you write a function that reads a file and counts its lines?

#### Medium

1. Given a list of numbers and a target, how would you find the two numbers that add up to the target?
2. How would you check whether two strings are anagrams of each other?
3. How would you count how often each word appears in a piece of text?
4. How would you flatten a list that contains other lists, nested to any depth?
5. How would you merge two sorted lists into one sorted list?
6. How would you find the second largest number in a list?
7. How would you check whether the brackets in a string are balanced and in the right order?
8. Given a list of words, how would you group the ones that are anagrams of each other?
9. How would you split a list into chunks of size n?
10. How would you write a decorator that logs how long a function takes to run?
11. How would you write a context manager, first with `__enter__` and `__exit__` and then with `contextlib`?
12. How would you write a generator that yields Fibonacci numbers?
13. How would you write a custom exception and raise it when some input is not valid?

#### Hard

1. How would you write a retry decorator that waits longer after each failure?
2. How would you build an LRU cache from scratch?
3. How would you flatten a nested dictionary into a single level with dot-separated keys?
4. How would you write a decorator that limits how often a function can be called?
5. How would you write a custom iterator class that works in a `for` loop?
6. How would you write a thread-safe singleton using `__new__`?
7. How would you write a decorator that takes its own arguments?
8. How would you fetch many URLs at the same time with `asyncio` and handle the ones that fail?

### System design

#### Easy

1. How would you design the classes for a library management system?
2. How would you design a bank account class that supports deposits, withdrawals and balance checks?
3. How would you design the data model for a to-do app?

#### Medium

1. How would you design a parking lot using object-oriented design?
2. How would you design an in-memory key-value store where keys can expire?
3. How would you design a logging library with levels and handlers?
4. How would you design a plugin system for a Python application?

#### Hard

1. How would you design a real-time notification service in Python, and what constraints would you raise first?
2. How would you design a distributed web scraper with workers and a queue?
3. How would you design a task scheduler like Celery beat?
4. How would you design a pipeline that processes millions of rows?

## Django

### Theory

#### Easy

1. What is Django, and what problems does it solve for a developer?
2. What is the MVT pattern in Django, and how is it different from MVC?
3. What is the difference between a project and an app in Django?
4. What are `django-admin`, `manage.py` and the `startapp` command used for?
5. What goes in a Django project's `settings.py`, and what is `INSTALLED_APPS` for?
6. What is the Django ORM, and why would you use it instead of writing SQL?
7. What are migrations in Django, and what is the difference between `makemigrations` and `migrate`?
8. What is the difference between function-based and class-based views in Django?
9. How does URL routing work in Django, and what do `path`, `re_path` and `include` do?
10. How do tags, filters and template inheritance work in Django's template language?
11. What is the Django admin, and when is it useful?
12. What is the difference between `get()`, `filter()`, `all()` and `exclude()` in the Django ORM?
13. What happens when `get()` finds no rows, or finds more than one?
14. What is the difference between static files and media files in Django?
15. What is the difference between a `Form` and a `ModelForm` in Django?
16. What is the difference between `null=True` and `blank=True` on a Django model field?
17. When would you use a `ForeignKey`, a `OneToOneField` or a `ManyToManyField`?
18. What is the difference between `render()`, `redirect()` and `HttpResponse` in a Django view?
19. What does `get_object_or_404` do, and why is it handy in a view?
20. What do you use the Django shell for?
21. What is a CSRF attack, and what does `{% csrf_token %}` do to prevent it?
22. What can you configure in the `Meta` class of a Django model?
23. Which model field types do you use most in Django, and what is the difference between `auto_now` and `auto_now_add`?
24. What are WSGI and ASGI, and how are they different?
25. What does `DEBUG=True` do in Django, and why should you turn it off in production?
26. How do you connect a Django project to PostgreSQL?

#### Medium

1. What happens in Django from the moment a request arrives until the response is sent back?
2. Why are Django QuerySets lazy, and when do they actually run a query?
3. What is the difference between `select_related` and `prefetch_related`, and when would you use each?
4. What is the N+1 query problem, and how do you fix it in Django?
5. What is the difference between `annotate()` and `aggregate()` in the Django ORM?
6. What are `F()` expressions and `Q()` objects used for in Django?
7. How do `values()`, `values_list()`, `only()` and `defer()` differ in Django?
8. What does `related_name` do on a Django relationship, and which `on_delete` options can you choose from?
9. What is a through model on a many-to-many field, and when do you need one?
10. How do abstract base classes, multi-table inheritance and proxy models differ in Django?
11. What is a custom model manager for in Django?
12. How does `transaction.atomic` work in Django, and what happens when an exception is raised inside it?
13. How does middleware work in Django, and what would you use it for?
14. What are Django signals, and when is overriding `save()` or calling a function a better choice?
15. What is the difference between authentication and authorization, and how do groups and permissions work in Django?
16. How do you choose between `AbstractUser`, `AbstractBaseUser` and a separate profile model?
17. Why should you set up a custom user model at the start of a Django project?
18. How do sessions and cookies work in Django?
19. Which caching options does Django give you, and when would you use each?
20. What are context processors in Django, and when would you write one?
21. How do Django's generic class-based views work with mixins such as `LoginRequiredMixin`?
22. How does Django protect you against CSRF, XSS, SQL injection and clickjacking?
23. What do `bulk_create` and `update()` skip compared with calling `save()` on each object?
24. What do `get_or_create` and `update_or_create` do, and can they still run into race conditions?
25. How do you serve static and media files for a Django site in production?
26. How do Django, Flask and FastAPI compare, and when would you pick each?
27. How do you use Django as the backend for a React app, and how do you deal with CORS and CSRF?

#### Hard

1. How do `transaction.atomic`, `on_commit` and `select_for_update` work together in Django?
2. How do you run Django migrations safely in production?
3. When would you drop down to raw SQL in Django, and how do you do it safely?
4. How do you add indexes in Django models, and when would you use a partial index?
5. How do you use more than one database in Django, and what does a database router do?
6. How would you use read replicas and connection pooling with Django, and what can go wrong?
7. What is the contenttypes framework in Django, and what are the downsides of generic relations?
8. How well does Django support async today, and what are its limits?
9. When would you use middleware, a view decorator or a mixin in Django?
10. How do you decide when and how to invalidate a cache in a Django app?
11. How do you run Celery reliably in production, thinking about retries, idempotency, acknowledgements and poison messages?
12. What is on your security checklist before a Django site goes to production?
13. How would you upgrade a Django project from version 4.2 to 5.2 LTS?
14. Which Django pitfalls do experienced developers watch out for?

### Coding

#### Easy

1. How would you write a Django `Post` model with an author foreign key and created and updated timestamps?
2. How would you write a function-based Django view that returns JSON?
3. How would you write a Django URL pattern that captures an integer ID and passes it to a view?
4. How would you write a `ModelForm` and a view that saves it?
5. How would you write a Django template that loops over posts and formats a value with a filter?
6. How would you register a model in the Django admin with searchable fields and custom list columns?
7. How would you write a Django query for the posts published in the last 7 days?

#### Medium

1. A Django loop prints the author of each post and runs one query per post. How would you fix it?
2. How would you use `annotate()` to count the posts each author has written?
3. How would you write a Django query that matches either of two conditions using `Q` objects?
4. How would you increase a page view counter safely when many requests arrive at once, using `F()`?
5. How would you write a Django middleware that logs how long each request takes?
6. How would you write a custom model manager that returns only published posts?
7. How would you write a signal that creates a profile whenever a new user is created?
8. How would you write a Django `ListView` with pagination?
9. How would you write a data migration in Django with `RunPython`?
10. How would you write a custom Django management command?
11. How would you write a Django view that accepts a file upload and checks the file before saving it?
12. How would you test a Django view with `TestCase` and the test client?

#### Hard

1. Two customers buy the last item at the same moment. How would you use `select_for_update` to stop overselling?
2. How would you add a required column to a huge table in Django with no downtime?
3. How would you implement soft delete in Django with a custom manager and queryset?
4. How would you write a custom model field or a custom lookup in Django?
5. How would you update a million rows in batches without locking the whole table?
6. How would you make sure a Celery task is queued only after the database transaction commits?
7. How would you write an async Django view that calls two external APIs at the same time?

### System design

#### Easy

1. How would you design the Django models for a blog with users, posts, comments and tags?
2. How would you design the Django models for a library app?
3. How would you design a to-do app in Django where each user logs in and sees only their own tasks?

#### Medium

1. How would you design the Django models for an online store with products, variants, orders and payments?
2. How would you design a URL shortener in Django?
3. How would you design file uploads that are processed in the background with Celery?
4. How would you organize settings and secrets for the development, staging and production versions of a Django app?
5. How would you design a background job setup for a Django app with Celery and Redis?

#### Hard

1. An order list page with 100,000 rows takes 6 seconds to load. What would you check, and in what order?
2. A page in a Django app is slow in production. How would you find out why?
3. How would you build a multi-tenant SaaS product in Django, and would you use a shared schema or a schema per tenant?
4. How would you scale a Django app across several servers?
5. What would a production setup for Django look like, from the web server down to the database and cache?
6. How would you design a service layer for a large Django codebase?
7. How would you add audit logging to a Django app, so that you can see who changed what?
8. How would you design an uptime monitoring service with Django and Celery?

## Django REST Framework (DRF)

### Theory

#### Easy

1. What is Django REST Framework, and why would you use it instead of plain Django views?
2. What is REST, and what are its main constraints?
3. What is a serializer in Django REST Framework, and how is a `ModelSerializer` different?
4. What do serialization and deserialization mean in an API?
5. What does `is_valid()` do on a serializer, and what do you find in `validated_data` and `errors`?
6. What is `APIView` in Django REST Framework, and what does the `@api_view` decorator do?
7. How are the `Request` and `Response` objects in Django REST Framework different from Django's own?
8. Which HTTP methods map to the list, create, retrieve, update, partial update and destroy actions of a viewset?
9. What is the difference between a PUT and a PATCH request?
10. What is the browsable API in Django REST Framework, and when is it useful?
11. How do you return the right status code from a Django REST Framework view, such as 201 after creating something?
12. What is a viewset, and what does a router do for it?
13. Which authentication and permission classes come with Django REST Framework?
14. What is the `REST_FRAMEWORK` dictionary in Django settings used for?
15. What do `read_only` and `write_only` do on a serializer field, and when would you use them?

#### Medium

1. How do you choose between `APIView`, `GenericAPIView`, `ViewSet` and `ModelViewSet`?
2. What are mixins such as `ListModelMixin` and `CreateModelMixin` for in Django REST Framework?
3. What is the difference between `DefaultRouter` and `SimpleRouter`, and what does the `@action` decorator do?
4. What is the difference between field-level and object-level validation in a serializer?
5. How do the different related fields in a serializer represent a relationship, and when would you use each?
6. When would you override `get_queryset()`, `get_serializer_class()` and `perform_create()`?
7. How is token authentication different from JWT, and what are access and refresh tokens for?
8. What are the trade-offs between session authentication and JWT for an API?
9. What is the difference between `has_permission` and `has_object_permission`?
10. How do page number, limit-offset and cursor pagination compare in Django REST Framework?
11. How do filtering, search and ordering work in Django REST Framework?
12. Which throttling classes does Django REST Framework offer, and when would you use each?
13. Which ways of versioning an API does Django REST Framework support, and which do you prefer?
14. What do parsers and renderers do, and how does content negotiation work?
15. How do you document an API built with Django REST Framework?
16. What is CORS, and how do you set it up for a Django API with `django-cors-headers`?

#### Hard

1. Why can a `ModelSerializer` be slow on large responses, and how do you speed it up?
2. How do you keep JWT authentication secure, thinking about revocation, rotation and where the client stores tokens?
3. How do optimistic and pessimistic locking compare when two clients update the same record through an API?
4. When should you not use viewsets and routers?
5. How would you choose between Django REST Framework, Django Ninja and FastAPI for a new API?
6. Which serializer mistakes do even experienced teams make?
7. What is HATEOAS, and are hyperlinked APIs worth the effort?

### Coding

#### Easy

1. How would you write a `ModelSerializer` for a `Product` model?
2. How would you write an API view that lists products and lets you create new ones?
3. How would you write a `ModelViewSet` and register it with a router?
4. How would you turn on token authentication for a single API view?
5. How would you turn on pagination for every list endpoint in Django REST Framework?

#### Medium

1. How would you add both field-level and object-level validation to a serializer?
2. How would you write a reusable custom validator for a serializer field?
3. How would you add a computed field to a serializer with `SerializerMethodField`?
4. How would you write a nested serializer that supports both creating and updating the nested objects?
5. How would you pass the current request to a serializer and use it there?
6. How would you write a permission class that lets only the owner edit an object?
7. How would you add JWT login and token refresh to an API with SimpleJWT?
8. How would you add filtering, search and ordering to a list endpoint?
9. How would you add an extra route to a viewset with the `@action` decorator?
10. How would you write a custom exception handler for a Django REST Framework API?
11. How would you write an API endpoint that accepts an image upload?
12. How would you test an API endpoint with `APITestCase` and `APIClient`?

#### Hard

1. An endpoint with nested serializers runs hundreds of queries. How would you bring that down?
2. How would you write a custom authentication class that checks an API key or a signed request?
3. How would you write an endpoint that validates and creates many objects in one request?
4. How would you write a POST endpoint that is safe to retry, using idempotency keys?
5. How would you write a throttle backed by Redis that works across several servers?
6. How would you cache an API response and clear it when the data changes?
7. How would you write an endpoint that accepts a long task, returns 202 straight away and finishes the work with Celery?

### System design

#### Easy

1. How would you design the REST endpoints for a blog API?
2. How would you design the URLs and HTTP methods for a to-do API?

#### Medium

1. How would you design the API for a shopping cart and checkout?
2. How would you design a login flow that uses JWT access and refresh tokens?
3. How would you design API versioning for a mobile app when many people still run old versions?

#### Hard

1. A list endpoint built with Django REST Framework is slow in production. How would you debug it?
2. How would you design object-level permissions for an API with millions of objects?
3. How would you design a multi-tenant API so that no query can ever return another tenant's data?
4. How would you design webhooks that you can both send and receive safely?
5. How would you design a public API from end to end, with rate limits, pagination and versioning?
6. How would you change an API without breaking the clients that already use it?

## SQL

### Theory

#### Easy

1. What is SQL, and what is a relational database management system?
2. What is the difference between DDL, DML, DCL, TCL and DQL commands in SQL?
3. What is the difference between a primary key, a foreign key and a unique key?
4. What is a candidate key, and what is a composite key?
5. Which constraints can you put on a column in SQL, and what does each one do?
6. What is the difference between `DELETE`, `TRUNCATE` and `DROP`?
7. What is the difference between `WHERE` and `HAVING`?
8. In what order does a database run the parts of a `SELECT` query?
9. What is the difference between `CHAR` and `VARCHAR`?
10. What is the difference between an inner join, a left join, a right join and a full outer join?
11. What is a self-join, what is a cross join, and when would you use them?
12. What is the difference between `UNION` and `UNION ALL`?
13. What are aggregate functions in SQL, and which ones do you use most?
14. What is the difference between `COUNT(*)`, `COUNT(column)` and `COUNT(DISTINCT column)`?
15. How does `NULL` behave in comparisons, and why do you write `IS NULL` instead of `= NULL`?
16. What do `COALESCE` and `NULLIF` do?
17. What is the difference between `DISTINCT` and `GROUP BY`?
18. What do `LIKE`, `IN` and `BETWEEN` do in a `WHERE` clause?
19. What is a view in SQL, and what is an index?
20. What is normalization, and what do the first, second and third normal forms mean?
21. What are the ACID properties of a database transaction?

#### Medium

1. What is a subquery, and what makes a subquery correlated?
2. What is the difference between `EXISTS` and `IN`, and why can `NOT IN` surprise you when there are NULLs?
3. How do you choose between a common table expression, a subquery and a temporary table?
4. What is the difference between a window function and `GROUP BY`, and what does `PARTITION BY` do?
5. What is the difference between `ROW_NUMBER`, `RANK` and `DENSE_RANK`?
6. What is the difference between a clustered and a non-clustered index?
7. What is a composite index, and why does the order of its columns matter?
8. When does an index help, when does it hurt, and what is a covering index?
9. What is the difference between a view and a materialized view?
10. What is the difference between a stored procedure and a function in SQL, and what is a trigger?
11. What is denormalization, and when would you use it?
12. What are the SQL isolation levels, and which of them allow dirty, non-repeatable and phantom reads?
13. What is a deadlock in a database, and how do you prevent it?
14. How can a join cause double-counting, and how do you avoid it?
15. What is SQL injection, and how do parameterized queries stop it?

#### Hard

1. How do you read the output of `EXPLAIN ANALYZE`, and what do you look for first?
2. What is the difference between a sequential scan, an index scan and a bitmap scan?
3. How do B-tree, hash, GIN and GiST indexes differ in PostgreSQL, and when would you use each?
4. What are partial and expression indexes, and when would you create one?
5. What is MVCC, and why does PostgreSQL need `VACUUM`?
6. What does `SELECT ... FOR UPDATE` do, and how do `SKIP LOCKED` and `NOWAIT` change it?
7. What is the difference between optimistic and pessimistic locking, and when would you use each?
8. What is the difference between `ROWS` and `RANGE` in a window frame?
9. Why can't you use `ROW_NUMBER` in a `WHERE` clause, and what do you do instead?
10. What does the `NTILE` function do, and when would you use it?
11. What is the difference between OLTP and OLAP systems?
12. How do you decide between a SQL and a NoSQL database for a new project?

### Coding (queries)

#### Easy

1. How would you write a query that finds the employees who earn more than a given salary?
2. How would you write a query that counts the employees in each department?
3. How would you write a query that finds duplicate email addresses in a table?
4. How would you write a query that finds the second-highest salary?
5. How would you write a query that finds the employees whose name starts with the letter A?
6. How would you write a query that finds the orders placed in the last 30 days?
7. How would you write a query that lists every employee with the name of their department?

#### Medium

1. How would you write a query that finds the top three salaries in each department?
2. How would you write a query that finds the nth-highest salary?
3. How would you write a query that finds the rows in one table that have no match in another table?
4. How would you write a query that finds the customers who have never placed an order?
5. How would you write a query that shows a running total of daily revenue?
6. How would you use `LAG` to show how much a daily figure changed from the day before?
7. How would you write a query that shows each product's sales as a percentage of its category's total?
8. How would you delete the duplicate rows in a table but keep one of each?
9. How would you write a query that finds the employees who earn more than their manager?
10. How would you write a query that finds the departments with more than five employees?
11. How would you use `CASE WHEN` to show monthly revenue with one column per category?

#### Hard

1. How would you write a query that finds the numbers that appear at least three times in a row?
2. How would you write a query that works out how many users come back seven days after signing up?
3. How would you write a query that counts the active users over a rolling seven-day window?
4. How would you write a query that works out the click-through rate for each day?
5. How would you write a query that finds the median of a column?
6. How would you write a query that finds the missing dates in a daily series?
7. How would you write a query that finds each user's longest streak of daily logins?
8. How would you write a query that turns rows into columns?
9. How would you use a recursive query to list an org chart, starting from the CEO?
10. A query that joins orders and customers is slow. How would you rewrite it, and what would you expect the query plan to show before and after?

### System design (schema and scale)

#### Easy

1. How would you design the tables for a library with books, members and loans?
2. How would you design the tables for a blog with users, posts, comments and tags?

#### Medium

1. How would you design the database schema for an online store with products, orders, order items and payments?
2. How would you design the database schema for a hotel booking system?
3. An orders table is searched by customer, by status and by date. Which indexes would you add, and why?
4. How would you paginate a table with millions of rows, and why might you avoid `OFFSET`?

#### Hard

1. A query that used to be fast is now slow. How would you optimize it, step by step?
2. How would you run a schema migration on a huge table with no downtime?
3. How would you partition a table that keeps growing, and how would you choose between range, list and hash partitioning?
4. When would you use sharding and when would you use replication, and how do you deal with replication lag?
5. How would you add connection pooling with PgBouncer to a busy PostgreSQL database, and what could break?
6. How would you design the storage for time-series monitoring data?

## General backend

### Theory

#### Easy

1. What is a REST API?
2. What are the main HTTP methods, and what is each one for?
3. Which HTTP methods are safe, which are idempotent, and what do those words mean?
4. What do the common HTTP status codes mean, and can you give examples from the 200, 300, 400 and 500 ranges?
5. What is the difference between a 401 and a 403 response?
6. What happens when you type a URL into the browser and press enter?
7. What is the difference between HTTP and HTTPS, and what does TLS do?
8. What are HTTP headers, cookies and sessions?
9. What is the difference between authentication and authorization?
10. What is CORS, and why do browsers enforce it?
11. What is the difference between a framework and a library?
12. What is the difference between SQL and NoSQL databases?
13. What is caching, and why would you use it?
14. What is the difference between synchronous and asynchronous processing?
15. Why should you keep secrets in environment variables instead of in the code?
16. What is Git, and what is the difference between a merge and a rebase?
17. What is Docker, and what is the difference between an image and a container?
18. What is the difference between a monolith and microservices?

#### Medium

1. How do REST, GraphQL and gRPC compare, and when would you choose each?
2. What does it mean for an API to be stateless, and why does that help it scale?
3. How do JWTs, sessions and OAuth 2 each work, and when would you use them?
4. What is the difference between hashing a password and encrypting it, and why do people use bcrypt or Argon2?
5. How do the token bucket, leaky bucket and sliding window algorithms limit the rate of requests?
6. What do backend teams use Redis for besides caching?
7. What is the difference between cache-aside, write-through and write-back caching, and how do expiry and eviction fit in?
8. When do you need a message queue, and how do Celery, RabbitMQ and Kafka differ?
9. What is idempotency, and why does it matter when requests are retried?
10. What is the difference between concurrency and parallelism, and how can a deadlock happen?
11. What is the difference between logs, metrics and traces, and what would you monitor in a backend service?
12. What is the difference between unit, integration and end-to-end tests?
13. What does a CI/CD pipeline do, and which steps would you put in one?
14. What is the difference between a layer 4 and a layer 7 load balancer?
15. Why would you put Nginx in front of Gunicorn?
16. How do webhooks, polling, WebSockets and server-sent events compare?
17. Which of the OWASP Top 10 risks matter most for an API, and how do you guard against them?

#### Hard

1. What does the CAP theorem say, and how do strong and eventual consistency differ in practice?
2. What is the difference between horizontal and vertical scaling, and how would you choose a sharding strategy?
3. How does a distributed lock in Redis work, and what are the problems with it?
4. How does two-phase commit compare with the saga pattern?
5. What is the outbox pattern, and is exactly-once processing really possible?
6. How do circuit breakers, timeouts and retries with backoff and jitter work together?
7. What is a cache stampede, and how do you prevent one?
8. When would you choose an event-driven architecture over plain request and response?
9. How do blue-green, canary and rolling deployments differ, and when would you use each?
10. How do you secure the communication between your own services?

### Coding

#### Easy

1. How would you build a small API that can create, read, update and delete one resource?
2. How would you call an external API and handle errors and timeouts?
3. How would you write a Dockerfile for a Python web app?

#### Medium

1. How would you write a function that calls two APIs and combines the results into one JSON response?
2. How would you write a small URL shortener library that can shorten a URL and look the original up again?
3. How would you write a service that transfers money between two accounts, along with its tests?
4. How would you write a token bucket rate limiter?
5. You are given one long function that validates an order, works out the total and sends an email. How would you break it up?
6. How would you write a simple logger that supports levels and more than one output?

#### Hard

1. How would you write a distributed lock with Redis?
2. How would you write a retry wrapper with backoff, jitter and a circuit breaker?
3. How would you write a worker that reads jobs from a queue, retries failures and moves the hopeless ones to a dead-letter queue?
4. How would you write a webhook receiver that checks signatures and ignores duplicates?

### System design

#### Easy

1. How would you design the API for an online bookstore?
2. How would you design a URL shortener that runs on a single server?
3. How would you design a contact form that sends its email in the background?

#### Medium

1. How would you design a service that sends notifications by email, SMS and push?
2. How would you design a caching layer for a slow API?
3. How would you design a file upload service that stores files in Amazon S3?
4. How would you design an authentication service with JWT and refresh tokens?

#### Hard

1. How would you design a URL shortener that handles billions of links?
2. How would you design a rate limiter for an API that runs on many servers?
3. How would you design a hotel booking service that depends on a slow, old third-party API?
4. How would you design an online checkout that never sells more than is in stock?
5. How would you design an uptime monitoring system that checks thousands of websites?
6. How would you design a job queue with retries and dead-letter handling?
7. How would you design a real-time chat service?
8. How would you design a news feed like the one on a social network?
9. A production service has a memory leak or a CPU spike. How would you find the cause and fix it?
10. How would you design an API so that it stays backward compatible as it changes?
11. How would you move a monolith to separate services without stopping the business?

## Sources

- [Hyring: Top 60 Django Interview Questions](https://hyring.com/jobseeker-toolkit/interview-questions/technical/django)
- [Weekday: Django Interview Questions 2026](https://www.weekday.works/post/django-interview-questions)
- [GoLinuxCloud: Django interview questions for experienced developers](https://www.golinuxcloud.com/django-interview-questions-experienced/)
- [GoLinuxCloud: Python developer interview questions](https://www.golinuxcloud.com/python-developer-interview-questions/)
- [GoLinuxCloud: SQL technical interview questions](https://www.golinuxcloud.com/sql-technical-interview-questions/)
- [InterviewPrep: Django REST Framework interview questions](https://interviewprep.org/django-rest-framework-interview-questions/)
- Glassdoor: Python backend developer and engineer interview reports
