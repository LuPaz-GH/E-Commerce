import { useState } from 'react'
import { Modal, Button, Alert, Form, Table, Badge, Spinner } from 'react-bootstrap'
import { api } from '../../lib/api.js'
import { normalize } from '../../lib/format.js'

// Encabezados aceptados en la planilla (sin importar mayúsculas ni acentos) -> campo.
const HEADERS = {
  nombre: 'nombre',
  producto: 'nombre',
  categoria: 'categoria',
  precio: 'precio',
  'precio anterior': 'precio_anterior',
  'precio de lista': 'precio_anterior',
  stock: 'stock',
  cantidad: 'stock',
  descripcion: 'descripcion',
  fotos: 'fotos',
  foto: 'fotos',
  imagenes: 'fotos',
  opciones: 'opciones',
  talles: 'opciones',
  variantes: 'opciones',
}

/** Lee la primera hoja de un .xlsx y la convierte en filas con los nombres de campo del servidor. */
async function readFile(file) {
  const { readSheet } = await import('read-excel-file/browser') // se carga solo cuando se usa
  const sheet = await readSheet(file)
  const [header = [], ...rows] = sheet
  const columns = header.map((h) => HEADERS[normalize(h).trim()] ?? null)
  if (!columns.includes('nombre') || !columns.includes('precio')) {
    throw new Error('No encontramos las columnas "Nombre" y "Precio" en la primera fila. Usá la planilla modelo.')
  }
  return rows
    .map((cells, i) => {
      const row = { row: i + 2 } // +2: la fila 1 es el encabezado
      columns.forEach((field, c) => {
        if (field && cells[c] !== null && cells[c] !== undefined) row[field] = cells[c]
      })
      return row
    })
    .filter((r) => Object.keys(r).length > 1) // filas vacías
}

export default function ImportProducts({ show, onHide, onDone }) {
  const [rows, setRows] = useState(null)
  const [preview, setPreview] = useState(null)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [fileKey, setFileKey] = useState(0)

  const reset = () => {
    setRows(null)
    setPreview(null)
    setResult(null)
    setError(null)
    setFileKey((k) => k + 1)
  }

  const handleFile = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setBusy(true)
    setError(null)
    setPreview(null)
    setResult(null)
    try {
      if (!/\.xlsx$/i.test(file.name)) throw new Error('El archivo tiene que ser una planilla de Excel (.xlsx). Si es .xls o .csv, abrilo en Excel y guardalo como "Libro de Excel (.xlsx)".')
      const data = await readFile(file)
      if (data.length === 0) throw new Error('La planilla no tiene productos.')
      const res = await api('/admin/products/import', { method: 'POST', body: { dryRun: true, rows: data } })
      setRows(data)
      setPreview(res.rows)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const handleImport = async () => {
    setBusy(true)
    setError(null)
    try {
      const res = await api('/admin/products/import', { method: 'POST', body: { rows } })
      setResult(res)
      onDone?.()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const close = () => {
    reset()
    onHide()
  }

  const toCreate = preview?.filter((r) => r.action === 'crear').length ?? 0
  const toUpdate = preview?.filter((r) => r.action === 'actualizar').length ?? 0
  const withErrors = preview?.filter((r) => r.error) ?? []
  const valid = toCreate + toUpdate

  return (
    <Modal show={show} onHide={close} size="lg" backdrop={busy ? 'static' : true}>
      <Modal.Header closeButton={!busy}>
        <Modal.Title className="h5"><i className="bi bi-file-earmark-excel me-2 text-success"></i>Importar productos desde Excel</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {result ? (
          <Alert variant="success" className="mb-0">
            <Alert.Heading className="h6">¡Listo!</Alert.Heading>
            Se crearon <strong>{result.created}</strong> productos y se actualizaron <strong>{result.updated}</strong>.
            {result.failed > 0 && <> Quedaron sin importar <strong>{result.failed}</strong> filas con errores.</>}
          </Alert>
        ) : (
          <>
            <ol className="small text-secondary ps-3">
              <li>
                Descargá la <a href="/plantilla-productos.xlsx" download>planilla modelo</a> (tiene ejemplos y una hoja con
                instrucciones).
              </li>
              <li>Completá un producto por fila. Si un nombre ya existe en la tienda, ese producto se actualiza.</li>
              <li>Subila acá: primero vas a ver qué se va a cargar, y recién después confirmás.</li>
            </ol>

            <Form.Control key={fileKey} type="file" accept=".xlsx" onChange={handleFile} disabled={busy} className="mb-3" />

            {busy && !preview && (
              <div className="text-secondary small"><Spinner size="sm" className="me-2" />Leyendo la planilla...</div>
            )}
            {error && <Alert variant="danger">{error}</Alert>}

            {preview && (
              <>
                <div className="d-flex flex-wrap gap-2 mb-3">
                  <Badge bg="success" className="fs-6 fw-normal">{toCreate} nuevos</Badge>
                  <Badge bg="info" className="fs-6 fw-normal">{toUpdate} se actualizan</Badge>
                  {withErrors.length > 0 && <Badge bg="danger" className="fs-6 fw-normal">{withErrors.length} con errores</Badge>}
                </div>

                {withErrors.length > 0 && (
                  <>
                    <p className="small mb-2">
                      Estas filas <strong>no se van a importar</strong>. Podés corregirlas en la planilla y volver a subirla, o
                      importar ahora el resto:
                    </p>
                    <div style={{ maxHeight: 260, overflowY: 'auto' }} className="mb-2">
                      <Table size="sm" className="small mb-0">
                        <thead>
                          <tr><th>Fila</th><th>Producto</th><th>Problema</th></tr>
                        </thead>
                        <tbody>
                          {withErrors.map((r) => (
                            <tr key={r.row}>
                              <td>{r.row}</td>
                              <td>{r.name || <span className="text-secondary">(sin nombre)</span>}</td>
                              <td className="text-danger">{r.error}</td>
                            </tr>
                          ))}
                        </tbody>
                      </Table>
                    </div>
                  </>
                )}
              </>
            )}
          </>
        )}
      </Modal.Body>
      <Modal.Footer>
        {result ? (
          <>
            <Button variant="outline-secondary" onClick={reset}>Importar otra planilla</Button>
            <Button onClick={close}>Cerrar</Button>
          </>
        ) : (
          <>
            <Button variant="link" className="text-secondary" onClick={close} disabled={busy}>Cancelar</Button>
            <Button onClick={handleImport} disabled={busy || valid === 0}>
              {busy && preview ? 'Importando...' : `Importar ${valid} ${valid === 1 ? 'producto' : 'productos'}`}
            </Button>
          </>
        )}
      </Modal.Footer>
    </Modal>
  )
}
