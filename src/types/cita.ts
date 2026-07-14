export type EstadoCita = "programada" | "completada" | "en_busqueda" | "cancelada";
export type EstadoPago = "pendiente" | "pagado";

export interface Cita {
  id: string;
  user_id: string;
  responsable: string;
  nombre: string;
  estado: EstadoCita;
  dni: string;
  contrasena: string;
  pago: EstadoPago;
  fechas: string;
  notas: string;
  telefono: string;
  created_at: string;
  updated_at: string;
}
