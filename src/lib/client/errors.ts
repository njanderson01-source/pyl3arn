/** Beginner-friendly explanations of Python errors, shown next to the real traceback. */
const EXPLAIN: Record<string, { title: string; text: string }> = {
  SyntaxError: { title: "Python couldn't read this code", text: "Something is written in a way Python doesn't understand, often a missing quote, bracket, colon or comma. Look at the highlighted line and the one just before it." },
  IndentationError: { title: "Indentation problem", text: "Python uses indentation (spaces at the start of a line) to group code. Lines inside if/for/def must be indented by the same amount, usually 4 spaces." },
  TabError: { title: "Mixed tabs and spaces", text: "This line mixes tabs and spaces for indentation. Use the ⇥ key or 4 spaces consistently." },
  NameError: { title: "Unknown name", text: "You used a name Python doesn't know yet. Check spelling and capital letters, that the variable is created before this line, and that text is in quotes." },
  TypeError: { title: "Wrong type of value", text: "An operation got a value of the wrong type, like adding text to a number or calling something that isn't a function. Check the types involved, e.g. with type(x)." },
  IndexError: { title: "Position out of range", text: "You asked for a position that doesn't exist. Positions start at 0, so the last item of a list of length n is at n - 1." },
  KeyError: { title: "Missing dictionary key", text: "That key isn't in the dictionary. Check spelling and case, or use .get(key, default) when a key might be missing." },
  ValueError: { title: "Right type, wrong value", text: "The value has the right type but can't be used, e.g. int(\"abc\"). Check what the value actually contains." },
  AttributeError: { title: "That value doesn't have this method", text: "You used .something on a value that doesn't support it. Check the value's type and the method name." },
  ZeroDivisionError: { title: "Division by zero", text: "You divided by zero. Check the divisor before dividing." },
  FileNotFoundError: { title: "File not found", text: "No file exists at that path in the sandbox. Check the file name and folder." },
  ModuleNotFoundError: { title: "Module not available", text: "That module isn't installed or isn't allowed in the sandbox. The practice modules are requests and mock_ai." },
  ImportError: { title: "Import blocked or failed", text: "This import isn't available in the learning sandbox." },
  RecursionError: { title: "Too much recursion", text: "A function kept calling itself without stopping. Make sure there's a base case that returns without another call." },
  UnboundLocalError: { title: "Variable used before it's set here", text: "Inside a function, you assigned to this name, so Python treats it as local, but you read it before the assignment. Pass it in as a parameter instead." },
  EOFError: { title: "Input ran out", text: "Your program called input() more times than there are lines in the Input box. Add one line per input() call." },
  JSONDecodeError: { title: "Not valid JSON", text: "The text isn't valid JSON. Look for missing quotes, commas or brackets, and remember JSON uses double quotes." },
  ConnectionError: { title: "No internet in the sandbox", text: "Only the practice API at https://api.practice.dev is available here." },
  Timeout: { title: "Program took too long", text: "It was stopped automatically. Look for a loop whose condition never becomes False." },
  Stopped: { title: "Stopped", text: "You stopped the program." },
  OutputLimitExceeded: { title: "Too much output", text: "The program printed a huge amount of text, so it was stopped. A loop is probably printing more than you expect." },
  RuntimeUnavailable: { title: "Python isn't available", text: "The Python runtime failed to load. Check your connection and use Retry." },
};

export function explainError(type: string) {
  return EXPLAIN[type] ?? { title: type, text: "Read the last line of the traceback for the message, then the line number above it to see where Python noticed the problem." };
}
