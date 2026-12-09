import { useEffect, useState } from 'react'
import { fetchBlocks, fetchFloors, getErrorMessage, submitReading, uploadReadingsCsv } from '../services/energyWatchApi'
import { RESOURCE_UNITS } from '../services/numberFormat'

const CSV_MAX_BYTES = 2 * 1024 * 1024
const CSV_PREVIEW_ROW_COUNT = 10
const INPUT_CLASS = 'bg-surface border border-outline-variant rounded-lg p-2 text-body-md text-on-surface focus:ring-2 focus:ring-primary focus:outline-none'
const HOURS = Array.from({ length: 24 }, (_, hour) => hour)

function getTodayIstText() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
}

function formatHourOption(hour) {
  const pad = (number) => String(number).padStart(2, '0')
  return `${pad(hour)}:00 - ${pad((hour + 1) % 24)}:00 (Hour ${hour})`
}

function readCsvPreviewRows(csvText) {
  const lines = csvText.split(/\r?\n/).filter((line) => line.trim() !== '')
  const headerNames = lines[0].split(',').map((name) => name.trim())
  const rows = lines.slice(1).map((line) => {
    const cells = line.split(',').map((cell) => cell.trim())
    return Object.fromEntries(headerNames.map((name, index) => [name, cells[index] ?? '']))
  })
  return { headerNames, rows }
}

function getRowProblem(row) {
  const readingValue = Number(row.value)
  if (!row.blockCode || !row.floorNo || !row.resource || !row.timestamp) return 'Missing column'
  if (row.value === '' || Number.isNaN(readingValue)) return 'Value is not a number'
  if (readingValue < 0) return 'Negative value'
  if (new Date(row.timestamp) > new Date()) return 'Future timestamp'
  return ''
}

export default function ReadingsPage() {
  const [blocks, setBlocks] = useState([])
  const [floors, setFloors] = useState([])
  const [blockId, setBlockId] = useState('')
  const [floorId, setFloorId] = useState('')
  const [resource, setResource] = useState('electricity')
  const [dateText, setDateText] = useState(getTodayIstText())
  const [hour, setHour] = useState(0)
  const [readingValue, setReadingValue] = useState('')
  const [csvFile, setCsvFile] = useState(null)
  const [previewRows, setPreviewRows] = useState([])
  const [uploadResult, setUploadResult] = useState(null)
  const [message, setMessage] = useState({ text: '', isError: false })

  useEffect(() => {
    fetchBlocks()
      .then((result) => {
        setBlocks(result)
        if (result.length > 0) setBlockId(result[0]._id)
      })
      .catch((error) => setMessage({ text: getErrorMessage(error), isError: true }))
  }, [])

  useEffect(() => {
    if (!blockId) return
    fetchFloors({ blockId })
      .then((result) => {
        setFloors(result)
        setFloorId(result.length > 0 ? result[0]._id : '')
      })
      .catch((error) => setMessage({ text: getErrorMessage(error), isError: true }))
  }, [blockId])

  async function saveReading(isConfirmed) {
    try {
      await submitReading({ floorId, resource, date: dateText, hour: Number(hour), value: Number(readingValue), isConfirmed })
      setMessage({ text: 'Reading recorded.', isError: false })
      setReadingValue('')
    } catch (error) {
      const isExtreme = error.response?.status === 409 && error.response.data?.needsConfirmation
      if (isExtreme && window.confirm(`${getErrorMessage(error)} Save anyway?`)) return saveReading(true)
      setMessage({ text: getErrorMessage(error), isError: true })
    }
  }

  function handleReadingSubmit(event) {
    event.preventDefault()
    setMessage({ text: '', isError: false })
    saveReading(false)
  }

  async function handleCsvChoose(event) {
    const chosenFile = event.target.files[0]
    setUploadResult(null)
    setPreviewRows([])
    setCsvFile(null)
    if (!chosenFile) return
    if (chosenFile.size > CSV_MAX_BYTES) {
      setMessage({ text: 'File is larger than 2 MB.', isError: true })
      return
    }
    const { rows } = readCsvPreviewRows(await chosenFile.text())
    setCsvFile(chosenFile)
    setPreviewRows(rows)
    setMessage({ text: '', isError: false })
  }

  async function sendCsv(isConfirmed) {
    try {
      const result = await uploadReadingsCsv(csvFile, isConfirmed)
      setUploadResult(result)
    } catch (error) {
      const isExtreme = error.response?.status === 409 && error.response.data?.needsConfirmation
      if (isExtreme && window.confirm(`${getErrorMessage(error)} Upload anyway?`)) return sendCsv(true)
      setMessage({ text: getErrorMessage(error), isError: true })
    }
  }

  function handleErrorReportDownload() {
    const reportLines = ['row,reason', ...uploadResult.rejectedRows.map((rejected) => `${rejected.row},"${rejected.reason}"`)]
    const reportUrl = URL.createObjectURL(new Blob([reportLines.join('\n')], { type: 'text/csv' }))
    const link = document.createElement('a')
    link.href = reportUrl
    link.download = 'readings-error-report.csv'
    link.click()
    URL.revokeObjectURL(reportUrl)
  }

  const problemCount = previewRows.filter((row) => getRowProblem(row)).length

  return (
    <>
      <div className="flex flex-col gap-space-xs">
        <h1 className="text-headline-lg font-headline-lg text-on-background">Utility Readings &amp; Data Ingestion</h1>
        <p className="text-body-lg text-on-surface-variant">Submit manual hourly floor readings or bulk upload CSV logs across hostel blocks.</p>
      </div>

      {message.text && (
        <div role="alert" className={`rounded-lg p-4 ${message.isError ? 'bg-error-container text-on-error-container' : 'bg-emerald-100 text-emerald-800'}`}>{message.text}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-space-lg">
        <div className="bg-surface-container-lowest border border-outline-variant/30 rounded-lg p-space-lg flex flex-col gap-space-lg shadow-sm">
          <div className="flex items-center justify-between border-b border-outline-variant/20 pb-space-md">
            <h2 className="text-title-lg font-title-lg text-on-surface flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">edit_note</span>
              Manual Reading Entry
            </h2>
            <span className="text-label-sm text-on-surface-variant bg-surface-container px-2 py-1 rounded">One floor, one hour</span>
          </div>
          <form className="flex flex-col gap-space-md" onSubmit={handleReadingSubmit}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-md">
              <div className="flex flex-col gap-1">
                <label htmlFor="reading-block" className="text-label-md font-label-md text-on-surface-variant">Block</label>
                <select id="reading-block" className={INPUT_CLASS} value={blockId} onChange={(event) => setBlockId(event.target.value)}>
                  {blocks.map((block) => <option key={block._id} value={block._id}>Block {block.code}</option>)}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="reading-floor" className="text-label-md font-label-md text-on-surface-variant">Floor</label>
                <select id="reading-floor" className={INPUT_CLASS} value={floorId} onChange={(event) => setFloorId(event.target.value)}>
                  {floors.map((floor) => <option key={floor._id} value={floor._id}>Floor {floor.floorNo}</option>)}
                </select>
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-label-md font-label-md text-on-surface-variant">Resource Type</span>
              <div className="grid grid-cols-2 gap-2">
                <label className="border border-outline-variant rounded-lg p-3 flex items-center gap-2 cursor-pointer hover:bg-surface-container-low transition-colors">
                  <input checked={resource === 'electricity'} onChange={() => setResource('electricity')} className="text-primary focus:ring-primary" name="resource" type="radio" />
                  <span className="text-body-md font-medium text-on-surface flex items-center gap-1">
                    <span className="material-symbols-outlined text-sm text-primary">bolt</span> Electricity (kWh)
                  </span>
                </label>
                <label className="border border-outline-variant rounded-lg p-3 flex items-center gap-2 cursor-pointer hover:bg-surface-container-low transition-colors">
                  <input checked={resource === 'water'} onChange={() => setResource('water')} className="text-primary focus:ring-primary" name="resource" type="radio" />
                  <span className="text-body-md font-medium text-on-surface flex items-center gap-1">
                    <span className="material-symbols-outlined text-sm text-tertiary">water_drop</span> Water (Litres)
                  </span>
                </label>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-md">
              <div className="flex flex-col gap-1">
                <label htmlFor="reading-date" className="text-label-md font-label-md text-on-surface-variant">Date</label>
                <input id="reading-date" className={INPUT_CLASS} type="date" max={getTodayIstText()} value={dateText} onChange={(event) => setDateText(event.target.value)} required />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="reading-hour" className="text-label-md font-label-md text-on-surface-variant">Hour (0-23)</label>
                <select id="reading-hour" className={INPUT_CLASS} value={hour} onChange={(event) => setHour(event.target.value)}>
                  {HOURS.map((hourNumber) => <option key={hourNumber} value={hourNumber}>{formatHourOption(hourNumber)}</option>)}
                </select>
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="reading-value" className="text-label-md font-label-md text-on-surface-variant">Usage This Hour</label>
              <div className="relative">
                <input id="reading-value" className={`w-full ${INPUT_CLASS} pl-3 pr-16`} placeholder="e.g. 14.25" type="number" min="0" step="any" value={readingValue} onChange={(event) => setReadingValue(event.target.value)} required />
                <span className="absolute right-3 top-2.5 text-label-sm text-on-surface-variant font-semibold">{RESOURCE_UNITS[resource]}</span>
              </div>
            </div>
            <button className="mt-space-sm bg-primary text-on-primary py-2.5 px-4 rounded-lg text-label-lg font-label-lg hover:bg-primary/90 transition-colors flex items-center justify-center gap-2" type="submit" disabled={!floorId}>
              <span className="material-symbols-outlined">save</span>
              Record Reading
            </button>
          </form>
        </div>

        <div className="bg-surface-container-lowest border border-outline-variant/30 rounded-lg p-space-lg flex flex-col gap-space-lg shadow-sm">
          <div className="flex items-center justify-between border-b border-outline-variant/20 pb-space-md">
            <h2 className="text-title-lg font-title-lg text-on-surface flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">upload_file</span>
              Bulk CSV Upload &amp; Validation
            </h2>
            <span className="text-label-sm text-on-surface-variant bg-surface-container px-2 py-1 rounded">Max 2 MB</span>
          </div>
          <label className="border-2 border-dashed border-outline-variant rounded-lg p-space-lg flex flex-col items-center justify-center text-center bg-surface-container-low/50 hover:bg-surface-container-low transition-colors cursor-pointer">
            <span className="material-symbols-outlined text-4xl text-primary mb-2">cloud_upload</span>
            <p className="text-title-md text-on-surface font-medium">{csvFile ? csvFile.name : 'Choose your CSV file here'}</p>
            <p className="text-body-sm text-on-surface-variant mt-1">Columns: blockCode, floorNo, resource, timestamp, value</p>
            <input type="file" accept=".csv,text/csv" className="sr-only" onChange={handleCsvChoose} />
            <span className="mt-space-md bg-surface border border-outline-variant text-on-surface py-1.5 px-4 rounded-lg text-label-lg font-label-lg">Browse Files</span>
          </label>

          {previewRows.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-title-md font-title-md text-on-surface">Parsed Rows Preview</span>
                <span className="text-label-sm font-semibold text-primary">{Math.min(CSV_PREVIEW_ROW_COUNT, previewRows.length)} of {previewRows.length} rows shown</span>
              </div>
              <div className="overflow-x-auto border border-outline-variant/30 rounded-lg">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-container-low border-b border-outline-variant/30 text-label-sm text-on-surface-variant">
                      <th className="p-2.5">Block/Floor</th>
                      <th className="p-2.5">Resource</th>
                      <th className="p-2.5">Timestamp</th>
                      <th className="p-2.5">Value</th>
                      <th className="p-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="text-body-sm text-on-surface">
                    {previewRows.slice(0, CSV_PREVIEW_ROW_COUNT).map((row, index) => {
                      const problem = getRowProblem(row)
                      return (
                        <tr key={index} className={`border-b border-outline-variant/20 ${problem ? 'bg-error-container/20' : ''}`}>
                          <td className="p-2.5">{row.blockCode} / F{row.floorNo}</td>
                          <td className="p-2.5">{row.resource}</td>
                          <td className="p-2.5 font-mono">{row.timestamp}</td>
                          <td className="p-2.5 font-mono">{row.value}</td>
                          <td className="p-2.5">
                            <span className={`text-label-sm px-2 py-0.5 rounded font-semibold ${problem ? 'bg-error-container text-on-error-container' : 'bg-emerald-100 text-emerald-800'}`}>{problem || 'Valid'}</span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              <button onClick={() => sendCsv(false)} className="bg-primary text-on-primary py-2 px-4 rounded-lg text-label-lg font-label-lg hover:bg-primary/90 transition-colors">
                Upload {previewRows.length} rows{problemCount > 0 ? ` (${problemCount} look invalid)` : ''}
              </button>
            </div>
          )}

          {uploadResult && (
            <div className="flex items-center justify-between bg-surface-container-low p-3 rounded-lg border border-outline-variant/20">
              <div className="flex items-center gap-2">
                <span className={`material-symbols-outlined ${uploadResult.rejectedCount > 0 ? 'text-error' : 'text-emerald-600'}`}>{uploadResult.rejectedCount > 0 ? 'error' : 'check_circle'}</span>
                <span className="text-body-sm font-medium text-on-surface">
                  {uploadResult.savedCount} saved, {uploadResult.duplicateCount} duplicates skipped, {uploadResult.rejectedCount} rejected
                </span>
              </div>
              {uploadResult.rejectedCount > 0 && (
                <button onClick={handleErrorReportDownload} className="bg-surface border border-outline-variant text-on-surface py-1.5 px-3 rounded text-label-sm font-label-sm hover:bg-surface-container transition-colors flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm">download</span>
                  Download Error Report
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
