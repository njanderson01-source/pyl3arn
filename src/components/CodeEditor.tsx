"use client";
import { useEffect, useRef } from "react";
import { EditorView, Decoration, keymap, lineNumbers, highlightActiveLine, drawSelection, highlightActiveLineGutter } from "@codemirror/view";
import { EditorState, Compartment } from "@codemirror/state";
import { defaultKeymap, history, historyKeymap, indentWithTab, undo, redo, indentMore, indentLess } from "@codemirror/commands";
import { python } from "@codemirror/lang-python";
import { tags as t } from "@lezer/highlight";
import { syntaxHighlighting, HighlightStyle, indentOnInput, bracketMatching, indentUnit } from "@codemirror/language";

interface Props {
  value: string;
  onChange?: (v: string) => void;
  readOnly?: boolean;
  label: string;
  extraKeys?: boolean;
  minLines?: number;
  errorLine?: number | null;
}

const KEYS: { label: string; insert?: string; cmd?: "tab" | "untab" | "undo" | "redo"; aria?: string }[] = [
  { label: "⇥", cmd: "tab", aria: "Indent" }, { label: "⇤", cmd: "untab", aria: "Outdent" },
  { label: "( )", insert: "()" }, { label: "[ ]", insert: "[]" }, { label: "{ }", insert: "{}" },
  { label: ":", insert: ":" }, { label: '"', insert: '""' }, { label: "'", insert: "''" }, { label: "=", insert: " = " },
  { label: "#", insert: "# " }, { label: "_", insert: "_" }, { label: ".", insert: "." }, { label: ",", insert: ", " },
  { label: "↶", cmd: "undo", aria: "Undo" }, { label: "↷", cmd: "redo", aria: "Redo" },
];

// Syntax colours come from CSS variables so both themes meet WCAG AA contrast (see globals.css).
const accessibleHighlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.definitionKeyword, t.moduleKeyword, t.operatorKeyword], color: "var(--syn-kw)", fontWeight: "600" },
  { tag: [t.string, t.special(t.string)], color: "var(--syn-str)" },
  { tag: [t.number, t.bool, t.null, t.atom], color: "var(--syn-num)" },
  { tag: [t.comment, t.lineComment], color: "var(--syn-com)", fontStyle: "italic" },
  { tag: [t.function(t.definition(t.variableName)), t.definition(t.className), t.className], color: "var(--syn-def)", fontWeight: "600" },
  { tag: [t.function(t.variableName), t.standard(t.variableName)], color: "var(--syn-fn)" },
  { tag: t.invalid, color: "var(--bad)", textDecoration: "underline wavy" },
]);

export function CodeEditor({ value, onChange, readOnly, label, extraKeys = true, minLines = 6, errorLine }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const ro = useRef(new Compartment());
  const errDeco = useRef(new Compartment());
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!host.current) return;
    const v = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(), highlightActiveLineGutter(), history(), drawSelection(), indentOnInput(), bracketMatching(), highlightActiveLine(),
          indentUnit.of("    "), EditorState.tabSize.of(4),
          python(), syntaxHighlighting(accessibleHighlight),
          keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
          ro.current.of([EditorState.readOnly.of(!!readOnly), EditorView.editable.of(!readOnly)]),
          errDeco.current.of([]),
          EditorView.contentAttributes.of({ "aria-label": label, tabindex: "0", autocapitalize: "off", autocorrect: "off", spellcheck: "false" }),
          EditorView.theme({ "&": { minHeight: `${minLines * 1.5 + 0.5}em` }, ".cm-scroller": { minHeight: `${minLines * 1.5 + 0.5}em` } }),
          EditorView.updateListener.of((u) => { if (u.docChanged) onChangeRef.current?.(u.state.doc.toString()); }),
        ],
      }),
    });
    view.current = v;
    // Read-only editors have no editable content, so make the scroll area itself keyboard-reachable.
    if (readOnly) { v.scrollDOM.tabIndex = 0; v.scrollDOM.setAttribute("aria-label", `${label} (read-only)`); v.scrollDOM.setAttribute("role", "region"); }
    return () => { v.destroy(); view.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // External value changes (reset, load saved code).
  useEffect(() => {
    const v = view.current;
    if (v && v.state.doc.toString() !== value) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } });
  }, [value]);

  useEffect(() => {
    view.current?.dispatch({ effects: ro.current.reconfigure([EditorState.readOnly.of(!!readOnly), EditorView.editable.of(!readOnly)]) });
  }, [readOnly]);

  useEffect(() => {
    const v = view.current;
    if (!v) return;
    const ext = errorLine
      ? EditorView.decorations.compute(["doc"], (state) => {
          if (errorLine > state.doc.lines) return Decoration.none;
          return Decoration.set([Decoration.line({ class: "cm-error-line" }).range(state.doc.line(errorLine).from)]);
        })
      : [];
    v.dispatch({ effects: errDeco.current.reconfigure(ext) });
  }, [errorLine]);

  const press = (k: (typeof KEYS)[number]) => {
    const v = view.current;
    if (!v) return;
    if (k.cmd === "tab") indentMore(v);
    else if (k.cmd === "untab") indentLess(v);
    else if (k.cmd === "undo") undo(v);
    else if (k.cmd === "redo") redo(v);
    else if (k.insert) {
      const { from, to } = v.state.selection.main;
      const pair = k.insert.length === 2 && "([{\"'".includes(k.insert[0]);
      v.dispatch({ changes: { from, to, insert: k.insert }, selection: { anchor: from + (pair ? 1 : k.insert.length) } });
    }
    v.focus();
  };

  return (
    <div className={`editor ${readOnly ? "editor-ro" : ""}`}>
      <div ref={host} className="editor-host" />
      {extraKeys && !readOnly && (
        <div className="extra-keys" role="toolbar" aria-label="Coding keys">
          {KEYS.map((k) => (
            <button key={k.label} type="button" className="key" aria-label={k.aria ?? `Insert ${k.label}`} onMouseDown={(e) => e.preventDefault()} onClick={() => press(k)}>{k.label}</button>
          ))}
        </div>
      )}
    </div>
  );
}
