import { useEffect, useRef } from 'react'
import Icon from './Icon'
export default function Modal({ title, children, onClose }) {
  const ref = useRef(null)
  useEffect(() => { const el = ref.current; el.showModal(); return () => el.close() }, [])
  return <dialog ref={ref} className="modal" onCancel={onClose} aria-label={title} onClick={e => { if (e.target === ref.current) onClose() }}>
    <div className="modal-inner"><header className="modal-heading"><h2>{title}</h2><button className="icon-button" aria-label="Close dialog" onClick={onClose}><Icon name="close" /></button></header>{children}</div>
  </dialog>
}
