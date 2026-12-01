import { Injectable } from '@angular/core';
import { CitaAgendada, CitaPendientePago, ItemCatalogo } from '../models/catalogo.model';
import { CITAS_INICIALES } from '../models/catalogo.data';

@Injectable({
  providedIn: 'root',
})
export class CitasService {
  serviciosSeleccionadosCita: string[] = [];
  paquetesSeleccionadosCita: string[] = [];
  productosSeleccionadosCita: string[] = [];
  citaPendientePago: CitaPendientePago | null = null;
  citas: CitaAgendada[] = [...CITAS_INICIALES];

  agregarItemACita(item: ItemCatalogo): boolean {
    if (item.tipo === 'servicio') {
      if (this.serviciosSeleccionadosCita.includes(item.id)) return false;
      this.serviciosSeleccionadosCita = [...this.serviciosSeleccionadosCita, item.id];
      return true;
    } else if (item.tipo === 'paquete') {
      if (this.paquetesSeleccionadosCita.includes(item.id)) return false;
      this.paquetesSeleccionadosCita = [...this.paquetesSeleccionadosCita, item.id];
      return true;
    } else if (item.tipo === 'producto') {
      if (this.productosSeleccionadosCita.includes(item.id)) return false;
      this.productosSeleccionadosCita = [...this.productosSeleccionadosCita, item.id];
      return true;
    }
    return false;
  }

  get totalItemsEnCita(): number {
    return (
      this.serviciosSeleccionadosCita.length +
      this.paquetesSeleccionadosCita.length +
      this.productosSeleccionadosCita.length
    );
  }

  existeCitaEnFechaHora(fechaIso: string, hora24: string): boolean {
    return this.citas.some((c) => c.fechaIso === fechaIso && c.hora24 === hora24);
  }

  prepararCitaParaPago(cita: CitaPendientePago): void {
    this.citaPendientePago = cita;
  }

  agregarCita(nueva: Omit<CitaAgendada, 'id'>): CitaAgendada {
    const creada: CitaAgendada = { ...nueva, id: 'cita-' + Date.now() };
    this.citas.unshift(creada);
    return creada;
  }

  cancelarCita(id: string): void {
    this.citas = this.citas.filter((c) => c.id !== id);
  }

  limpiarCitaPendiente(): void {
    this.citaPendientePago = null;
    this.serviciosSeleccionadosCita = [];
    this.paquetesSeleccionadosCita = [];
    this.productosSeleccionadosCita = [];
  }
}
