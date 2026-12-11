import { useState } from 'react'
import { Table, Button, Modal, Form, Row, Col, Alert, Card } from 'react-bootstrap'
import { api } from '../../lib/api.js'
import { useFetch } from '../../lib/useFetch.js'
import Loading from '../../components/Loading.jsx'

/**
 * Tabla con alta, edición y baja para listas simples del panel (cupones, zonas de envío...).
 * - columns: [{ label, render: (item) => contenido, className }]
 * - fields:  [{ name, label, type: 'text' | 'number' | 'date' | 'select' | 'switch', options, required, md, help, placeholder }]
 */
export default function CrudTable({ path, itemName, columns, fields, emptyItem, intro }) {
  const { data: rows, loading, error, reload } = useFetch(path)
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState(null)
  const [actionError, setActionError] = useState(null)

  const openForm = (item = emptyItem) => {
    setFormError(null)
    setEditing(Object.fromEntries(Object.entries(item).map(([k, v]) => [k, v ?? ''])))
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    setFormError(null)
    try {
      if (editing.id) await api(`${path}/${editing.id}`, { method: 'PUT', body: editing })
      else await api(path, { method: 'POST', body: editing })
      setEditing(null)
      reload()
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (item) => {
    if (!window.confirm(`¿Eliminar este ${itemName}?`)) return
    setActionError(null)
    try {
      await api(`${path}/${item.id}`, { method: 'DELETE' })
      reload()
    } catch (err) {
      setActionError(err.message)
    }
  }

  if (loading && !rows) return <Loading />
  if (error) return <Alert variant="danger">{error}</Alert>

  return (
    <>
      <div className="d-flex justify-content-between align-items-start gap-3 mb-3">
        <div className="text-muted small">{intro}</div>
        <Button className="text-nowrap" onClick={() => openForm()}>
          <i className="bi bi-plus-lg me-2"></i>Nuevo {itemName}
        </Button>
      </div>
      {actionError && <Alert variant="danger">{actionError}</Alert>}

      <Card className="shadow-sm border-0">
        <Table responsive hover className="mb-0 align-middle">
          <thead>
            <tr>
              {columns.map((c) => <th key={c.label} className={c.className}>{c.label}</th>)}
              <th className="text-end">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={columns.length + 1} className="text-center text-muted py-4">No hay ningún {itemName} todavía.</td></tr>
            )}
            {rows.map((row) => (
              <tr key={row.id}>
                {columns.map((c) => <td key={c.label} className={c.className}>{c.render(row)}</td>)}
                <td className="text-end text-nowrap">
                  <Button size="sm" variant="outline-primary" className="me-2" onClick={() => openForm(row)} aria-label="Editar">
                    <i className="bi bi-pencil"></i>
                  </Button>
                  <Button size="sm" variant="outline-danger" onClick={() => handleDelete(row)} aria-label="Eliminar">
                    <i className="bi bi-trash"></i>
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>

      <Modal show={!!editing} onHide={() => setEditing(null)}>
        {editing && (
          <Form onSubmit={handleSave}>
            <Modal.Header closeButton>
              <Modal.Title className="h5">{editing.id ? `Editar ${itemName}` : `Nuevo ${itemName}`}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
              {formError && <Alert variant="danger">{formError}</Alert>}
              <Row className="g-3">
                {fields.map((f) => (
                  <Form.Group key={f.name} as={Col} md={f.md ?? 12} controlId={`crud-${f.name}`}>
                    {f.type === 'switch' ? (
                      <Form.Check
                        type="switch"
                        label={f.label}
                        checked={Boolean(editing[f.name])}
                        onChange={(e) => setEditing({ ...editing, [f.name]: e.target.checked })}
                      />
                    ) : (
                      <>
                        <Form.Label>{f.label}</Form.Label>
                        {f.type === 'select' ? (
                          <Form.Select value={editing[f.name]} onChange={(e) => setEditing({ ...editing, [f.name]: e.target.value })}>
                            {f.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                          </Form.Select>
                        ) : (
                          <Form.Control
                            type={f.type ?? 'text'}
                            required={f.required}
                            placeholder={f.placeholder}
                            min={f.type === 'number' ? 0 : undefined}
                            value={editing[f.name]}
                            onChange={(e) => setEditing({ ...editing, [f.name]: e.target.value })}
                          />
                        )}
                      </>
                    )}
                    {f.help && <Form.Text>{f.help}</Form.Text>}
                  </Form.Group>
                ))}
              </Row>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="secondary" onClick={() => setEditing(null)}>Cancelar</Button>
              <Button type="submit" disabled={saving}>{saving ? 'Guardando...' : 'Guardar'}</Button>
            </Modal.Footer>
          </Form>
        )}
      </Modal>
    </>
  )
}
