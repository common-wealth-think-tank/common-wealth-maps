import { useRef, useState } from 'react'
import Editor from '@monaco-editor/react'
import schema from '../schema/map.schema.json'
import { useEditor } from './store.js'
import { formatJson } from './format.js'

export default function JsonTab() {
  const config = useEditor((s) => s.config)
  const setConfig = useEditor((s) => s.setConfig)
  const [initial] = useState(() => formatJson(config))
  const [parseError, setParseError] = useState(null)
  const timer = useRef(null)

  const onMount = (editor, monaco) => {
    monaco.languages.json.jsonDefaults.setDiagnosticsOptions({
      validate: true,
      schemaRequest: 'ignore',
      schemas: [{ uri: 'https://common-wealth-maps/map.schema.json', fileMatch: ['*'], schema }],
    })
  }

  const onChange = (text) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      try {
        setConfig(JSON.parse(text))
        setParseError(null)
      } catch (e) {
        setParseError(e.message)
      }
    }, 400)
  }

  return (
    <div className="flex h-full flex-col">
      <div className="mb-4">
        <h2 className="text-[20px] leading-tight">JSON</h2>
        <p className="mt-1 text-sm text-mid">The map file itself. Changes here show in the preview and in the other pages.</p>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden border border-line">
        <Editor
          height="100%"
          defaultLanguage="json"
          defaultValue={initial}
          onChange={onChange}
          onMount={onMount}
          theme="vs"
          options={{
            minimap: { enabled: false },
            fontSize: 13,
            fontFamily: "'JetBrains Mono', ui-monospace, monospace",
            scrollBeyondLastLine: false,
            automaticLayout: true,
            tabSize: 2,
            wordWrap: 'on',
            lineNumbersMinChars: 3,
            renderLineHighlight: 'none',
          }}
        />
      </div>
      {parseError && <div className="mt-2 border-l-2 border-red-700 bg-red-50 px-3 py-2 text-sm text-red-800">{parseError}</div>}
    </div>
  )
}
