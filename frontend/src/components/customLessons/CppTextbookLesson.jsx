import React from 'react';

// Sixteen standalone C++ textbook lessons. The lesson key selects the chapter;
const chapters = {
  'cpp-lesson-01-introduction-setup': {
    title: 'Introduction and Development Setup',
    intro: 'C++ is a general-purpose programming language used to build applications, games, operating systems and performance-critical software. A C++ program is written as source code, compiled into an executable program, and then run.',
    sections: [
      ['How a C++ program works', 'You write instructions in a source file, commonly named main.cpp. A compiler checks the instructions and translates them into machine code. If the compiler reports an error, correct the source and compile again.'],
      ['Your first program', 'The iostream header provides standard input and output. The main function is the starting point of a normal C++ program. Statements usually end with a semicolon, and braces group a function body.', '#include <iostream>\n\nint main() {\n    std::cout << "Hello, world!" << std::endl;\n    return 0;\n}'],
      ['Understand the parts', 'The #include line makes input/output facilities available. int main() declares the program entry point. std::cout sends text to the console, while return 0 reports that the program ended successfully. C++ is case-sensitive: main and Main are different names.'],
      ['Compile and run', 'Use a C++ compiler such as GCC, Clang or the compiler supplied by your IDE. Save the file, compile it using a C++ standard supported by your course, and run the generated program. Read compiler messages carefully; the first reported error is often the most useful.']
    ],
    practice: 'Create a program that prints your name, your course and one reason you want to learn C++. Put each item on a separate output line.'
  },
  'cpp-lesson-02-variables-data-types': {
    title: 'Variables and Data Types',
    intro: 'A variable is a named storage location whose value a program can use or change. Every variable has a type, and its type determines what kind of value it can hold and which operations are appropriate.',
    sections: [
      ['Declaring and initializing', 'A declaration gives a variable a name and type. Initialization supplies its first value. Prefer initializing a variable when you declare it so that you do not accidentally use an unknown value.', 'int age = 23;\ndouble price = 19.95;\nchar grade = \'A\';\nbool isEnrolled = true;'],
      ['Common types', 'int stores whole numbers; float and double store numbers with fractional parts; char stores a single character; bool stores true or false. std::string stores text and is provided by the string header. Choose a type that matches the data you need.'],
      ['Changing values', 'Assignment uses a single equals sign. The expression on the right is evaluated and its result is stored in the variable on the left.', 'int score = 10;\nscore = 15;\nscore = score + 5;'],
      ['Naming variables', 'Use meaningful names such as studentAge or totalPrice. Names may contain letters, digits and underscores, but cannot begin with a digit or contain spaces. C++ names are case-sensitive. Avoid reserved keywords such as int and return.']
    ],
    practice: 'Declare variables for a student name, age, average mark and whether the student passed. Give each a suitable type and print their values.'
  },
  'cpp-lesson-03-strings-math': {
    title: 'Strings and Mathematical Operations',
    intro: 'Programs often combine text with calculations. C++ provides arithmetic operators for numeric values and the std::string type for working with text.',
    sections: [
      ['Working with strings', 'Include the string header and use std::string for text. The plus operator joins strings. A string can contain spaces and punctuation.', '#include <iostream>\n#include <string>\n\nint main() {\n    std::string first = "Ama";\n    std::string last = "Mensah";\n    std::cout << first + " " + last;\n    return 0;\n}'],
      ['Arithmetic operators', 'The main arithmetic operators are + for addition, - for subtraction, * for multiplication, / for division and % for the remainder after integer division. Parentheses control the order in which an expression is evaluated.'],
      ['Integer and decimal division', 'When both operands are integers, division produces an integer result and discards the fractional part. Use a floating-point operand when you need a decimal answer.', 'int whole = 7 / 2;          // 3\ndouble exact = 7.0 / 2;    // 3.5\nint remainder = 7 % 2;    // 1'],
      ['Combining expressions', 'You can store a calculation in a variable, or use the expression directly when printing. Keep calculations readable by using parentheses and descriptive variable names.']
    ],
    practice: 'Ask yourself to calculate the area and perimeter of a rectangle. Store its length and width in variables and print both results.'
  },
  'cpp-lesson-04-user-input-projects': {
    title: 'User Input and Beginner Projects',
    intro: 'Input makes a program interactive. std::cin reads values typed by the user, while std::cout displays prompts and results.',
    sections: [
      ['Reading a value', 'Use the extraction operator >> to read input into a variable. The variable must already exist and should have a type that matches the expected input.', '#include <iostream>\n\nint main() {\n    int age;\n    std::cout << "Enter your age: ";\n    std::cin >> age;\n    std::cout << "Next year you will be " << age + 1;\n    return 0;\n}'],
      ['Read more than one value', 'You can use several extraction operations in one statement. For example, std::cin >> length >> width; reads two values separated by whitespace.'],
      ['Input limitations', 'The >> operator reading a string stops at whitespace, so a full name containing a space is not captured as one value. std::getline can read a complete line. If you mix numeric extraction with getline, consume the pending newline first.'],
      ['Plan a small project', 'A useful beginner project has a clear input, a calculation or decision, and a useful output. Write down what information is needed before writing the code. Test normal values and unusual values.']
    ],
    practice: 'Build a simple age calculator: ask for a birth year and the current year, then display the approximate age. State the assumptions you make.'
  },
  'cpp-lesson-05-arrays': {
    title: 'Introduction to Arrays',
    intro: 'An array stores several values of the same type under one name. Each value is accessed using an index, and the first element has index zero.',
    sections: [
      ['Declare an array', 'The array size is part of its type and must be known when using a built-in array. Initialize elements inside braces.', 'int marks[4] = {75, 82, 68, 91};\nstd::cout << marks[0];  // 75'],
      ['Access and update elements', 'Use square brackets with an index to read or change an element. For an array of four elements, valid indexes are 0, 1, 2 and 3. Accessing an index outside the array is an error in your program logic and can cause undefined behaviour.'],
      ['Loop through an array', 'A loop is a convenient way to process every element. Use the array size to keep the index within its valid range.', 'int total = 0;\nfor (int i = 0; i < 4; ++i) {\n    total += marks[i];\n}'],
      ['When arrays are useful', 'Arrays are useful for a fixed collection such as a small set of marks or temperatures. For collections whose size changes, C++ provides containers such as std::vector.']
    ],
    practice: 'Create an array containing five test marks. Calculate and print the total and average using a loop.'
  },
  'cpp-lesson-06-functions': {
    title: 'Functions and Return Statements',
    intro: 'A function is a named block of code that performs a task. Functions help divide a program into smaller parts that can be understood, tested and reused.',
    sections: [
      ['Define and call a function', 'A function definition includes a return type, a name, parameters in parentheses and a body in braces. Calling the function runs its body.', 'void greet() {\n    std::cout << "Welcome to C++!";\n}\n\nint main() {\n    greet();\n    return 0;\n}'],
      ['Parameters and arguments', 'Parameters are variables listed in the function definition. Arguments are the values supplied when the function is called. A function can accept more than one parameter.'],
      ['Return a value', 'A function with a non-void return type sends a result back using return. The returned value should match, or be safely convertible to, the declared return type.', 'int add(int first, int second) {\n    return first + second;\n}\n\nint result = add(4, 6);'],
      ['Prototypes and scope', 'A function must be declared before it is used if its full definition appears later. A function prototype tells the compiler its name, return type and parameter types. Variables declared inside a function are local to that scope.']
    ],
    practice: 'Write a function named square that accepts an integer and returns its square. Call it with at least three different values.'
  },
  'cpp-lesson-07-if-else': {
    title: 'If, Else and Else-if Statements',
    intro: 'Conditional statements allow a program to choose which instructions to run. The condition is evaluated as true or false.',
    sections: [
      ['The if statement', 'An if statement runs its body only when its condition is true. Use comparison operators such as ==, !=, <, >, <= and >= to form conditions.', 'int mark = 72;\nif (mark >= 50) {\n    std::cout << "Pass";\n}'],
      ['if and else', 'Use else to provide an alternative when the if condition is false. Only one of the two branches is selected.', 'if (temperature > 30) {\n    std::cout << "Hot";\n} else {\n    std::cout << "Not hot";\n}'],
      ['Several alternatives', 'An else-if chain checks conditions in order. Once a condition is true, its branch runs and the remaining branches are skipped. Arrange conditions carefully, from the most specific to the more general where necessary.'],
      ['Logical operators', 'The && operator means AND, || means OR, and ! means NOT. Combine conditions to express rules such as a mark being within a range. Use parentheses when they make the intended logic clearer.']
    ],
    practice: 'Ask for a mark and display “Excellent”, “Good”, “Pass” or “Needs improvement” using a clearly defined set of ranges.'
  },
  'cpp-lesson-08-switch-calculator': {
    title: 'Switch Statements and an Improved Calculator',
    intro: 'A switch statement selects a branch based on the value of an expression. It is useful when one variable or expression is compared with several fixed alternatives.',
    sections: [
      ['Switch structure', 'Each case labels a possible value. The break statement exits the switch. Without break, execution can continue into the next case, a behaviour called fall-through.', 'switch (choice) {\n    case 1:\n        std::cout << "Add";\n        break;\n    case 2:\n        std::cout << "Subtract";\n        break;\n    default:\n        std::cout << "Invalid choice";\n}'],
      ['The default branch', 'The default branch runs when no case matches. It is optional, but it is useful for handling unexpected menu choices.'],
      ['Build a calculator', 'Read two numbers and an operation choice. Use a switch to select addition, subtraction, multiplication or division. Before dividing, check that the second number is not zero.'],
      ['Switch or if/else?', 'Use switch when comparing one expression against fixed values. Use if/else when conditions involve ranges, multiple variables or more complex logical expressions.']
    ],
    practice: 'Create a menu-driven calculator for +, -, * and /. Reject unknown operations and prevent division by zero.'
  },
  'cpp-lesson-09-while-loops': {
    title: 'While Loops and Guessing Game',
    intro: 'A loop repeats a block of code. A while loop checks its condition before each repetition, so its body may run zero times if the condition is initially false.',
    sections: [
      ['While loop structure', 'The loop continues while its condition remains true. Make sure something inside the loop changes the condition, otherwise the program may never stop.', 'int count = 1;\nwhile (count <= 5) {\n    std::cout << count << " ";\n    ++count;\n}'],
      ['Sentinel-controlled repetition', 'A sentinel is a special value that tells a loop to stop. For example, keep asking for a number until the user enters zero. Do not process the sentinel as ordinary data unless that is intended.'],
      ['A guessing game', 'Choose a secret number, ask the player to guess, and compare each guess with the secret. Give a hint that the guess is too high or too low. Stop when the player guesses correctly.'],
      ['Avoid infinite loops', 'Check that the loop condition can eventually become false. Update the relevant variable and test boundary values such as zero, one and the maximum expected input.']
    ],
    practice: 'Write a number guessing game with a fixed secret number. Count the guesses and display the number of attempts when the player succeeds.'
  },
  'cpp-lesson-10-for-loops': {
    title: 'For Loops and Exponent Functions',
    intro: 'A for loop is especially useful when the number of repetitions is known. Its header groups initialization, the continuation condition and the update expression.',
    sections: [
      ['For loop structure', 'The initialization runs once. The condition is checked before each iteration. The update expression runs after the body, then the condition is checked again.', 'for (int i = 1; i <= 5; ++i) {\n    std::cout << i << std::endl;\n}'],
      ['Counting in different directions', 'Change the starting value, condition and update to count down or move through a sequence. Ensure the condition agrees with the direction of the update.'],
      ['Nested loops', 'A loop can appear inside another loop. The inner loop completes its repetitions for each iteration of the outer loop. Nested loops are often used for tables and grids.'],
      ['Calculate a power', 'To calculate a whole-number exponent without a library function, start the result at one and multiply it by the base the required number of times. Define how your program handles a zero or negative exponent.']
    ],
    practice: 'Write a function that calculates base raised to a non-negative integer exponent using a for loop. Test exponent zero and one.'
  },
  'cpp-lesson-11-two-dimensional-arrays': {
    title: 'Two-Dimensional Arrays and Nested Loops',
    intro: 'A two-dimensional array organises values in rows and columns. It is useful for representing a small table, grid or matrix.',
    sections: [
      ['Declare a two-dimensional array', 'Specify the number of rows and columns. Each element is accessed with two indexes: the row index followed by the column index.', 'int grid[2][3] = {\n    {1, 2, 3},\n    {4, 5, 6}\n};\nstd::cout << grid[1][2];  // 6'],
      ['Traverse rows and columns', 'Use an outer loop for rows and an inner loop for columns. The inner loop visits each column in the current row before the outer loop advances.'],
      ['Update a cell', 'Assign a new value using both indexes, for example grid[0][1] = 9. Always ensure each index is within the declared dimensions.'],
      ['Think in tables', 'A seating plan, timetable or board game can be modelled as a grid. Decide what each row and column represents before choosing the array dimensions.']
    ],
    practice: 'Create a 3 by 3 integer grid, print it as rows and columns, and calculate the sum of all its elements.'
  },
  'cpp-lesson-12-comments-pointers': {
    title: 'Code Comments and Pointers',
    intro: 'Comments explain code to people and are ignored by the compiler. Pointers are variables that store memory addresses, allowing a program to refer indirectly to another object.',
    sections: [
      ['Write useful comments', 'A single-line comment begins with // and continues to the end of the line. A block comment begins with /* and ends with */. Explain why a section exists rather than repeating exactly what the code already says.', '// Calculate the final price after discount.\ndouble finalPrice = price * (1.0 - discount);'],
      ['Understand addresses', 'The address-of operator & obtains the address of an object. A pointer type indicates the kind of object the pointer is intended to point to.', 'int score = 90;\nint* scoreAddress = &score;'],
      ['Dereference a pointer', 'The unary * operator accesses the object through a pointer. A valid pointer must refer to a live object before it is dereferenced. A null pointer does not point to an object.', 'int score = 90;\nint* ptr = &score;\nstd::cout << *ptr;  // 90\n*ptr = 95;'],
      ['Use nullptr safely', 'Initialize a pointer to nullptr when it does not yet point to an object. Check that it is not null before dereferencing. Pointers require care because using an invalid or expired address can cause undefined behaviour.']
    ],
    practice: 'Create an integer, store its address in a pointer, print the value through the pointer, then change the value through the pointer.'
  },
  'cpp-lesson-13-classes-objects': {
    title: 'Classes and Objects',
    intro: 'Object-oriented programming groups data and the functions that operate on that data. A class describes a type; an object is an instance of that class.',
    sections: [
      ['Define a class', 'A class body contains members. Use public for members that should be accessible from outside and private for implementation details that should be protected.', 'class Student {\npublic:\n    std::string name;\n    int age;\n};'],
      ['Create objects', 'After defining a class, create variables of that class type. Each object has its own member values. Use the dot operator to access public members.'],
      ['Add member functions', 'A member function belongs to a class and can work with that object’s data. It can be declared inside the class and defined separately, or defined within the class body.'],
      ['Encapsulation', 'Encapsulation keeps an object’s internal state controlled. Making data private and exposing carefully designed public functions helps prevent invalid changes and makes the class easier to maintain.']
    ],
    practice: 'Create a Book class with a title and page count. Create two Book objects and display each object’s details.'
  },
  'cpp-lesson-14-constructors': {
    title: 'Constructors and Object Functions',
    intro: 'A constructor is a special member function that runs when an object is created. It gives the object a valid initial state.',
    sections: [
      ['Constructor basics', 'A constructor has the same name as its class and has no return type. A default constructor takes no required arguments. You can provide your own constructor to initialise members.', 'class Student {\npublic:\n    std::string name;\n    int age;\n\n    Student(std::string studentName, int studentAge)\n        : name(studentName), age(studentAge) {}\n};'],
      ['Member initializer lists', 'The colon after the constructor parameter list introduces a member initializer list. It initializes members directly and is generally preferred to assigning values in the constructor body.'],
      ['Overloaded constructors', 'A class may have more than one constructor, provided their parameter lists differ. This lets callers create objects using different sets of starting information.'],
      ['Object member functions', 'Member functions can read or update the object’s state. Keep each function focused on one clear responsibility and choose names that describe the action.']
    ],
    practice: 'Add a constructor to a Rectangle class that accepts length and width. Add a member function that returns the area.'
  },
  'cpp-lesson-15-getters-setters': {
    title: 'Getters and Setters',
    intro: 'Getters and setters are public member functions used to read and update private data. They let a class control how its internal values are accessed.',
    sections: [
      ['Private data', 'A private member cannot be accessed directly by ordinary code outside the class. This protects the object from uncontrolled changes.', 'class Account {\nprivate:\n    double balance = 0.0;\npublic:\n    double getBalance() const { return balance; }\n};'],
      ['Write a getter', 'A getter returns a value without changing the object. If it does not modify the object, mark the member function const.'],
      ['Write a setter', 'A setter can validate a proposed value before storing it. For example, an account balance should not be set to a negative value unless the design explicitly allows that state.', 'void setBalance(double amount) {\n    if (amount >= 0.0) {\n        balance = amount;\n    }\n}'],
      ['Why validation matters', 'Validation rules belong close to the data they protect. A well-designed class should make invalid states difficult to create and should clearly communicate when an update is rejected.']
    ],
    practice: 'Create a Student class with a private mark. Add a getter and a setter that accepts only marks from 0 to 100.'
  },
  'cpp-lesson-16-inheritance': {
    title: 'Inheritance',
    intro: 'Inheritance allows a new class to reuse and extend the members of an existing class. The original class is commonly called the base class, and the new class is the derived class.',
    sections: [
      ['Create a base class', 'Put common data and behaviour in a base class when several related types share them. Keep the interface small and meaningful.', 'class Person {\npublic:\n    void introduce() const {\n        std::cout << "I am a person.";\n    }\n};'],
      ['Derive a class', 'Use a colon and an access specifier to derive a class. Public inheritance models an “is-a” relationship: a derived object can be used where the base type is expected.', 'class Student : public Person {\npublic:\n    void study() const {\n        std::cout << "Studying C++.";\n    }\n};'],
      ['Extend behaviour', 'A derived class can add its own members and functions. It can also override suitable virtual functions from the base class to provide specialised behaviour.'],
      ['Use inheritance carefully', 'Inheritance is useful when there is a genuine shared relationship. Do not use it only to avoid copying a few lines of code; composition, where one object contains another, may be a better design.']
    ],
    practice: 'Create a Person base class and a Student derived class. Give each a function and create a Student object that can call both functions.'
  }
};



// Expanded textbook material follows the same 16-part sequence as the companion
// video course. These additions deepen the reading without creating extra lessons.
const additionalSections = {
  'cpp-lesson-01-introduction-setup': [
    ['Install and prepare a C++ environment', 'On Windows, install a C++ toolchain such as the MinGW-w64 GCC compiler or use an IDE that bundles a compiler. On macOS, install the Xcode Command Line Tools or another supported compiler. On Linux, install GCC or Clang through your distribution package manager. After installation, confirm that the compiler is available from your terminal and check its version. The exact menu names differ by operating system, so follow the instructions for the toolchain you choose.'],
    ['Create, compile and run a project', 'Create a folder for your project and save the source file with a .cpp extension. Open the folder in your editor, compile the source, read any diagnostics, and run the executable. Keep source files separate from generated build files so that you can find and maintain your work.'],
    ['Draw a simple shape with console output', 'Console output can be arranged into rows to create a simple text shape. Each line is a separate string, and spaces help position the characters. This is a useful first exercise in controlling output before learning loops.', '#include <iostream>\\nint main() {\\n    std::cout << \"  *  \\\\n\";\\n    std::cout << \" *** \\\\n\";\\n    std::cout << \"*****\\\\n\";\\n    return 0;\\n}']
  ],
  'cpp-lesson-02-variables-data-types': [
    ['Constants and choosing a suitable type', 'Use const when a value should not change after initialization. For example, a tax rate or the number of days in a week is usually better represented as a constant. Use double for calculations that need a fractional part, and remember that floating-point values can have small representation inaccuracies.'],
    ['Type conversion and safe calculations', 'C++ may convert values between types during an expression or assignment. Be deliberate about conversions: assigning a decimal to an integer discards the fractional part. Convert explicitly when the intended change is clear, and avoid narrowing values unexpectedly.']
  ],
  'cpp-lesson-03-strings-math': [
    ['Useful string operations', 'The length or size of a string tells you how many characters it contains. You can access individual characters with an index, but valid character indexes run from zero to size() minus one. Check that a string is not empty before accessing its first character.'],
    ['Operator precedence and remainder', 'Multiplication, division and remainder are evaluated before addition and subtraction unless parentheses change the order. The remainder operator is useful for checking whether a number is even: a number is even when number % 2 equals zero.']
  ],
  'cpp-lesson-04-user-input-projects': [
    ['Build a two-number calculator', 'Ask the user for two numbers and an operation. Read the values, perform the selected calculation, and print a clearly labelled result. Check for division by zero before dividing. Keep input, calculation and output as separate steps so each part is easy to test.'],
    ['Build a Mad Libs word game', 'A Mad Libs program asks the player for words such as a name, place, adjective and verb, then inserts those answers into a prepared story. Use std::getline when an answer may contain spaces. Give each prompt a clear label and print the completed story after all answers have been collected.'],
    ['Test interactive programs', 'Try ordinary input, values at the boundaries, and unexpected input. A beginner program can first assume valid numeric input, but a more reliable program should check whether extraction succeeded and recover or report an error when it did not.']
  ],
  'cpp-lesson-05-arrays': [
    ['Initialize and inspect every element', 'An array can be initialized with a brace-enclosed list. If fewer values are supplied than the array size, remaining elements are value-initialized when the list initialization form is used. Use loops to inspect or update the elements consistently.'],
    ['Find a value and calculate statistics', 'A common array task is to search for a target value. Visit each element, compare it with the target, and record whether a match was found. Similar loops can calculate a total, average, minimum or maximum.']
  ],
  'cpp-lesson-06-functions': [
    ['Pass values and avoid unnecessary repetition', 'A function parameter receives an argument when the function is called. Passing by value gives the function its own copy. For larger objects, passing by const reference can avoid a copy while preventing the function from modifying the original object.'],
    ['Keep functions focused', 'A function should usually perform one clearly described task. Give it a name that explains its purpose, use parameters for the information it needs, and return a result when the caller needs one. Small focused functions are easier to test and reuse.']
  ],
  'cpp-lesson-07-if-else': [
    ['Combine conditions carefully', 'Use && when every condition must be true and || when at least one condition must be true. C++ uses short-circuit evaluation: the second part of an && expression is skipped when the first part is false, and the second part of an || expression is skipped when the first part is true.'],
    ['Avoid common condition mistakes', 'Use == to compare values and = to assign a value. Check the order of else-if branches because the first true branch wins. Test values just below, exactly on, and just above each boundary in a grading or eligibility rule.']
  ],
  'cpp-lesson-08-switch-calculator': [
    ['Handle invalid operations and edge cases', 'A calculator should tell the user when an operation is not supported instead of silently returning a misleading answer. For division, check the divisor before performing the operation. Consider whether decimal division is required and choose numeric types accordingly.'],
    ['Organize a menu-driven program', 'Display the available operations, read the user selection, and handle that selection in one switch statement. Keep each case short; move more complex calculations into functions when the program grows.']
  ],
  'cpp-lesson-09-while-loops': [
    ['Validate a repeated input', 'A while loop can keep asking until a value meets a rule, such as a mark between zero and one hundred. Explain the valid range in the prompt and ensure every unsuccessful attempt leads to another input.'],
    ['Trace loop execution', 'Before running a loop, write down the initial value, condition, body update and stopping value. Trace a few iterations by hand. This helps identify off-by-one errors and loops that never terminate.']
  ],
  'cpp-lesson-10-for-loops': [
    ['Understand loop boundaries', 'A loop using i < limit stops before limit, while i <= limit includes limit. Choose the condition to match the number of repetitions required. Be careful when counting array elements: an array of length n uses indexes from zero through n - 1.'],
    ['Use loops to build patterns', 'Nested for loops can print rows of characters, multiplication tables and rectangular patterns. The outer loop controls the rows; the inner loop controls the items printed in each row.']
  ],
  'cpp-lesson-11-two-dimensional-arrays': [
    ['Calculate row and column totals', 'A nested loop can calculate a total for each row or column. Reset the running total at the correct point: reset it once per row for row totals, or once per column for column totals.'],
    ['Check dimensions and indexes', 'For an array declared as values[rows][columns], the first index must be smaller than rows and the second smaller than columns. Keep the loop limits tied to the correct dimension to avoid accessing memory outside the array.']
  ],
  'cpp-lesson-12-comments-pointers': [
    ['Pointer types and nullptr', 'An int pointer is intended to point to an int, while a char pointer is intended to point to a char. nullptr represents a pointer that currently points to no object. A pointer must be valid and point to a live object before it is dereferenced.'],
    ['Understand why pointers matter', 'Pointers are used when working with dynamically allocated objects, efficient function interfaces and data structures such as linked lists. They are powerful, but ownership and object lifetime must be considered carefully. Prefer safer standard-library tools when they meet the requirement.']
  ],
  'cpp-lesson-13-classes-objects': [
    ['Construct objects and access members', 'Create an object by declaring a variable with the class name as its type. Use the dot operator to call a public member function or access a public data member. Each object maintains its own non-static data.'],
    ['Design a class around responsibility', 'Choose members that describe the object and functions that express what it can do. Keep data private when it needs protection, and expose a small public interface that makes valid use straightforward.']
  ],
  'cpp-lesson-14-constructors': [
    ['Default and parameterized construction', 'A default constructor creates an object without caller-supplied values. A parameterized constructor accepts information needed for initialization. If you declare your own constructor, the compiler does not automatically provide every form of default construction.'],
    ['Initialize objects into a valid state', 'A constructor should establish the conditions that make an object safe to use. Validate incoming values where necessary and initialize every data member. Member initializer lists are especially important for const members and reference members.']
  ],
  'cpp-lesson-15-getters-setters': [
    ['Control updates with validation', 'A setter is not required for every private member. Provide one only when callers need to change that value. A setter can reject an invalid value, preserve an invariant, or return a status to tell the caller whether the update succeeded.'],
    ['Use const-correct getters', 'A getter that only reads an object should normally be marked const. This documents its behaviour and allows it to be called on const objects. Return values or references deliberately so callers cannot accidentally bypass the class design.']
  ],
  'cpp-lesson-16-inheritance': [
    ['Understand inherited access', 'Public inheritance preserves the public interface of the base class for users of the derived class. Private base members are not directly accessible from the derived class. Protected members are accessible to derived classes but are not part of the ordinary public interface.'],
    ['Override virtual functions', 'A base class can declare a function virtual so a derived class can provide a specialised implementation. Use the override keyword on the derived function to ask the compiler to verify that it really overrides a base virtual function.'],
    ['Review the full course before the final examination', 'This is the final teaching section in the 16-section sequence. Before attempting the C++ Final Examination, review the complete progression: setup and output; variables and types; strings and calculations; input and projects; arrays; functions; if/else; switch; while and for loops; two-dimensional arrays; comments and pointers; classes and objects; constructors; getters and setters; and inheritance. The examination belongs after this inheritance lesson in Section 16, not in a new Section 17.']
  ]
};
Object.entries(additionalSections).forEach(([key, additions]) => {
  if (chapters[key]) chapters[key].sections.push(...additions);
});

export default function CppTextbookLesson({ student, lesson }) {
  const componentKey = lesson?.component_key || lesson?.componentKey;
  const chapter = chapters[componentKey] || null;
  const firstName = (student?.name || '').trim().split(/\\s+/)[0];
  if (!chapter) {
    return (
      <article className="w-full rounded-xl border border-amber-500/30 bg-amber-500/5 p-5" role="alert">
        <h1 className="text-xl font-bold">Textbook lesson unavailable</h1>
        <p className="mt-2 text-sm text-muted-foreground">This lesson is linked to an unknown C++ textbook chapter. Please ask the course instructor to check its custom lesson selection.</p>
      </article>
    );
  }
  return (
    <article className="w-full space-y-8 py-5">
      <header className="space-y-3 border-b border-border pb-6">
        <p className="text-sm font-semibold tracking-wide text-primary">C++ PROGRAMMING FOR BEGINNERS · TEXTBOOK LESSON</p>
        <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight">{chapter.title}</h1>
        <p className="text-base sm:text-lg leading-relaxed text-muted-foreground">{firstName ? firstName + ', ' : ''}{chapter.intro}</p>
      </header>
      {chapter.sections.map(([heading, explanation, code], index) => (
        <section key={heading} className="space-y-3">
          <h2 className="text-xl sm:text-2xl font-bold">{index + 1}. {heading}</h2>
          <p className="leading-8 text-foreground/90">{explanation}</p>
          {code && <pre className="overflow-x-auto rounded-xl border border-border bg-slate-950 p-4 text-sm leading-7 text-slate-100"><code>{code}</code></pre>}
        </section>
      ))}
      <section className="space-y-3 rounded-xl border border-primary/25 bg-primary/5 p-5">
        <h2 className="text-xl font-bold">Practice activity</h2>
        <p className="leading-8">{chapter.practice}</p>
      </section>
      <p className="border-t border-border pt-5 text-sm text-muted-foreground">Read through the examples, compile the code in your C++ environment, and experiment with changing the values. Understanding comes from running and modifying the examples yourself.</p>
    </article>
  );
}
