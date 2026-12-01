import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import {
  IonBackButton,
  IonBadge,
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardSubtitle,
  IonCardTitle,
  IonContent,
  IonFooter,
  IonHeader,
  IonIcon,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  calendarOutline,
  cartOutline,
  compassOutline,
  personOutline,
} from 'ionicons/icons';
import { EsteticaService, ItemCatalogo } from '../../services/estetica.service';
import { Alert } from '../../services/alert';

@Component({
  selector: 'app-detalle-producto',
  templateUrl: './detalle-producto.page.html',
  styleUrls: ['./detalle-producto.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonTitle,
    IonButton,
    IonBadge,
    IonContent,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardSubtitle,
    IonCardContent,
    IonFooter,
    IonIcon,
  ],
})
export class DetalleProductoPage {
  private alertService: Alert = inject(Alert);
  public esteticaService = inject(EsteticaService);
  private router = inject(Router);

  constructor() {
    addIcons({
      cartOutline,
      compassOutline,
      calendarOutline,
      personOutline,
    });
  }

  get itemActual(): ItemCatalogo {
    return this.esteticaService.productoSeleccionado;
  }

  agregarACita(): void {
    const fueNuevo = this.esteticaService.agregarItemACita(this.itemActual);
    const tipoTexto =
      this.itemActual.tipo === 'producto'
        ? 'productos'
        : this.itemActual.tipo === 'paquete'
          ? 'paquetes'
          : 'servicios';

    const mensaje = fueNuevo
      ? `Se agregó "${this.itemActual.nombre}" a tu cita (total seleccionados: ${this.esteticaService.totalItemsEnCita}). ¿Deseas seguir viendo ${tipoTexto} o ver tu cita ahora?`
      : `"${this.itemActual.nombre}" ya estaba en tu cita. ¿Deseas seguir viendo ${tipoTexto} o ir a ver tu cita?`;

    this.alertService.alertConfirm(
      fueNuevo ? 'Agregado a tu cita' : 'Ya está en tu cita',
      this.itemActual.nombre,
      mensaje,
      () => {
        this.router.navigate(['/nueva-cita']);
      },
      'Seguir viendo',
      'Ver cita'
    );
  }

  agregarAlCarrito(): void {
    if (this.itemActual.tipo !== 'producto') {
      this.alertService.alertMessage(
        'Solo en citas',
        'Los servicios y paquetes únicamente se pueden atender agendando una cita.'
      );
      return;
    }
    this.esteticaService.agregarAlCarrito(this.itemActual, 1);
    this.alertService.alertMessage(
      'Producto agregado',
      `Se agregó "${this.itemActual.nombre}" al carrito de compras.`
    );
  }
}
