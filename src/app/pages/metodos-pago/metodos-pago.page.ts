import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  IonBackButton,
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
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  calendarOutline,
  cardOutline,
  compassOutline,
  personOutline,
} from 'ionicons/icons';
import {
  EsteticaService,
  RespuestaPagoSandbox,
} from '../../services/estetica.service';
import { Alert } from '../../services/alert';

/** Tarjetas oficiales de prueba de Stripe Sandbox permitidas en la demostración */
const TARJETAS_TEST_STRIPE = new Set([
  '4242424242424242',
  '4242424242420000',
  '4242424242420002',
  '4000000000000002',
  '4000000000009995',
  '4242424242424111',
]);

@Component({
  selector: 'app-metodos-pago',
  templateUrl: './metodos-pago.page.html',
  styleUrls: ['./metodos-pago.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonTitle,
    IonContent,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardSubtitle,
    IonCardContent,
    IonList,
    IonListHeader,
    IonItem,
    IonLabel,
    IonSelect,
    IonSelectOption,
    IonInput,
    IonButton,
    IonFooter,
    IonIcon,
  ],
})
export class MetodosPagoPage implements OnInit {
  private alertService: Alert = inject(Alert);
  private cdr = inject(ChangeDetectorRef);
  public esteticaService = inject(EsteticaService);

  pagarCon = 'Stripe';
  metodoElegido: 'tarjeta' | 'oxxo' | 'spei' = 'tarjeta';

  titular = '';
  numeroTarjeta = '';
  expiracion = '';
  cvv = '';

  // Errores en tiempo real por campo
  errorTitular = '';
  errorTarjeta = '';
  errorExpiracion = '';
  errorCvv = '';

  procesando = false;
  reciboActual: RespuestaPagoSandbox | null = null;

  constructor() {
    addIcons({
      cardOutline,
      compassOutline,
      calendarOutline,
      personOutline,
    });
  }

  ngOnInit(): void {
    const nombreUsuario = this.esteticaService.usuario?.nombreCompleto?.trim() || '';
    if (nombreUsuario && !this.titular) {
      this.titular = nombreUsuario;
    }
  }

  get hayAlgoPorPagar(): boolean {
    return (
      !!this.esteticaService.citaPendientePago ||
      this.esteticaService.carrito.length > 0
    );
  }

  get totalACobrar(): number {
    if (this.esteticaService.citaPendientePago) {
      return this.esteticaService.citaPendientePago.total;
    }
    if (this.esteticaService.carrito.length > 0) {
      return this.esteticaService.totalCarrito;
    }
    return 0;
  }

  get redTarjetaDetectada(): string {
    const digitos = this.numeroTarjeta.replace(/\D/g, '');
    if (!digitos) return '';
    if (digitos.startsWith('4')) return 'Visa';
    if (digitos.startsWith('5') || digitos.startsWith('2')) return 'Mastercard';
    if (digitos.startsWith('3')) return 'American Express';
    return 'Red no reconocida';
  }

  alCambiarMetodo(): void {
    this.errorTitular = '';
    this.errorTarjeta = '';
    this.errorExpiracion = '';
    this.errorCvv = '';
  }

  // Sanitiza el titular: bloquea números, negativos, símbolos y espacios dobles/iniciales
  formatearTitular(event: any): void {
    const raw = String(event?.detail?.value ?? '');
    const teniaInvalidos = /[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]/.test(raw);
    let limpio = raw
      .replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]/g, '')
      .replace(/^\s+/, '')
      .replace(/\s{2,}/g, ' ')
      .slice(0, 60);

    this.titular = limpio;
    if (event?.target && event.target.value !== limpio) {
      event.target.value = limpio;
    }

    if (teniaInvalidos) {
      this.errorTitular = 'Solo se permiten letras (sin números, signos negativos ni símbolos).';
    } else {
      this.errorTitular = this.obtenerErrorTitular(limpio);
    }
  }

  // Bloquea signos negativos, letras y símbolos; agrupa en bloques de 4 dígitos
  formatearNumeroTarjeta(event: any): void {
    const raw = String(event?.detail?.value ?? '');
    const teniaNegativoOInvalido = /[^0-9\s]/.test(raw);
    const soloDigitos = raw.replace(/\D/g, '').slice(0, 16);
    const grupos = soloDigitos.match(/.{1,4}/g) || [];
    const formateado = grupos.join(' ');
    this.numeroTarjeta = formateado;
    if (event?.target && event.target.value !== formateado) {
      event.target.value = formateado;
    }

    if (raw.includes('-')) {
      this.errorTarjeta = 'No se permiten números negativos en la tarjeta.';
    } else if (teniaNegativoOInvalido) {
      this.errorTarjeta = 'Solo se permiten dígitos numéricos positivos (0-9).';
    } else if (soloDigitos.length === 16) {
      this.errorTarjeta = this.obtenerErrorTarjeta(formateado);
    } else if (soloDigitos.length > 0) {
      this.errorTarjeta = `Faltan ${16 - soloDigitos.length} dígitos (deben ser 16).`;
    } else {
      this.errorTarjeta = '';
    }
  }

  // Bloquea negativos y letras; formatea MM/AA
  formatearExpiracion(event: any): void {
    const raw = String(event?.detail?.value ?? '');
    const teniaNegativo = raw.includes('-');
    const soloDigitos = raw.replace(/\D/g, '').slice(0, 4);
    let formateado = soloDigitos;
    if (soloDigitos.length >= 3) {
      formateado = `${soloDigitos.slice(0, 2)}/${soloDigitos.slice(2, 4)}`;
    }
    this.expiracion = formateado;
    if (event?.target && event.target.value !== formateado) {
      event.target.value = formateado;
    }

    if (teniaNegativo) {
      this.errorExpiracion = 'No se permiten números negativos en la fecha de vencimiento.';
    } else if (formateado.length === 5) {
      this.errorExpiracion = this.obtenerErrorExpiracion(formateado);
    } else if (soloDigitos.length > 0) {
      this.errorExpiracion = 'Completa los 4 dígitos en formato MM/AA.';
    } else {
      this.errorExpiracion = '';
    }
  }

  // Bloquea negativos, espacios y letras en el CVV
  formatearCvv(event: any): void {
    const raw = String(event?.detail?.value ?? '');
    const teniaNegativo = raw.includes('-');
    const teniaInvalido = /\D/.test(raw);
    const soloDigitos = raw.replace(/\D/g, '').slice(0, 4);
    this.cvv = soloDigitos;
    if (event?.target && event.target.value !== soloDigitos) {
      event.target.value = soloDigitos;
    }

    if (teniaNegativo) {
      this.errorCvv = 'El CVV no puede ser un número negativo.';
    } else if (teniaInvalido) {
      this.errorCvv = 'El CVV solo acepta números positivos (sin espacios ni letras).';
    } else if (soloDigitos.length > 0) {
      this.errorCvv = this.obtenerErrorCvv(soloDigitos);
    } else {
      this.errorCvv = '';
    }
  }

  // --- VALIDACIONES ESTRICTAS ---

  obtenerErrorTitular(valor: string): string {
    const limpio = valor.trim().replace(/\s{2,}/g, ' ');

    if (!limpio) {
      return 'El nombre completo es obligatorio (no se aceptan solo espacios en blanco).';
    }

    if (/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]/.test(limpio)) {
      return 'El nombre solo puede contener letras y espacios (sin números ni signos negativos).';
    }

    // Contar únicamente letras reales (ignorando espacios en blanco)
    const soloLetras = limpio.replace(/\s+/g, '');
    if (soloLetras.length < 8) {
      return `El nombre es demasiado corto: escribe al menos 8 letras reales (llevas ${soloLetras.length}, sin contar espacios).`;
    }

    if (limpio.length > 60) {
      return 'El nombre no puede superar los 60 caracteres.';
    }

    // Exigir nombre y apellido (al menos 2 palabras reales de mínimo 2 letras cada una)
    const palabras = limpio.split(' ').filter((p) => p.length > 0);
    if (palabras.length < 2) {
      return 'Ingresa nombre y apellido completos (mínimo 2 palabras).';
    }

    if (palabras.some((p) => p.length < 2)) {
      return 'Cada palabra del nombre y apellido debe tener al menos 2 letras.';
    }

    // Evitar letras repetidas sin sentido (ej. "aaaa bbbb")
    if (/(.)\1{3,}/i.test(soloLetras)) {
      return 'El nombre contiene demasiadas letras repetidas seguidas.';
    }

    // Exigir al menos una vocal por palabra (evita texto aleatorio como "bcdfg hjklm")
    if (palabras.some((p) => !/[aeiouáéíóúü]/i.test(p))) {
      return 'Ingresa un nombre y apellido reales y legibles.';
    }

    return '';
  }

  private pasaAlgoritmoLuhn(digitos: string): boolean {
    let suma = 0;
    let duplicar = false;
    for (let i = digitos.length - 1; i >= 0; i--) {
      let n = Number(digitos[i]);
      if (duplicar) {
        n *= 2;
        if (n > 9) n -= 9;
      }
      suma += n;
      duplicar = !duplicar;
    }
    return suma % 10 === 0;
  }

  obtenerErrorTarjeta(valor: string): string {
    if (valor.includes('-')) {
      return 'No se permiten números negativos en la tarjeta.';
    }

    const limpio = valor.trim();
    if (!limpio) {
      return 'El número de tarjeta es obligatorio (no puede quedar vacío ni con espacios).';
    }

    if (/[^0-9\s]/.test(limpio)) {
      return 'El número de tarjeta solo debe contener dígitos positivos.';
    }

    const digitos = limpio.replace(/\D/g, '');
    if (digitos.length !== 16) {
      return `El número de tarjeta debe tener exactamente 16 dígitos (llevas ${digitos.length}).`;
    }

    // Rechazar puros ceros o todos los dígitos iguales (0000..., 1111..., 9999...)
    if (/^(\d)\1{15}$/.test(digitos)) {
      return 'El número de tarjeta no puede ser cero ni tener todos los dígitos iguales.';
    }

    // Rechazar secuencias falsas evidentes
    if (
      digitos === '1234567890123456' ||
      digitos === '0123456789012345' ||
      digitos === '9876543210987654' ||
      digitos === '1234123412341234'
    ) {
      return 'Ingresa un número de tarjeta válido (no se permiten secuencias genéricas).';
    }

    // Validar prefijo de red bancaria (Visa 4, Mastercard 5/2, Amex 3)
    if (!/^[2345]/.test(digitos)) {
      return 'Número de tarjeta inválido: debe iniciar con 4 (Visa), 5/2 (Mastercard) o 3 (Amex).';
    }

    // Validar dígito verificador de Luhn (permitiendo las tarjetas oficiales de prueba Stripe)
    if (!TARJETAS_TEST_STRIPE.has(digitos) && !this.pasaAlgoritmoLuhn(digitos)) {
      return 'El número de tarjeta no pasa la validación bancaria (algoritmo Luhn). Verifica los dígitos.';
    }

    return '';
  }

  obtenerErrorExpiracion(valor: string): string {
    if (valor.includes('-')) {
      return 'La fecha de vencimiento no puede tener números negativos.';
    }

    const limpio = valor.trim();
    if (!limpio) {
      return 'La fecha de vencimiento (MM/AA) es obligatoria.';
    }

    if (!/^\d{2}\/\d{2}$/.test(limpio)) {
      return 'Formato inválido. Usa exactamente MM/AA (ejemplo: 08/28).';
    }

    const [mesStr, anioStr] = limpio.split('/');
    const mes = Number(mesStr);
    const anio2 = Number(anioStr);

    if (!Number.isInteger(mes) || mes < 1 || mes > 12) {
      return 'El mes de vencimiento debe estar entre 01 y 12.';
    }

    const hoy = new Date();
    const anioActual = hoy.getFullYear();
    const mesActual = hoy.getMonth() + 1;
    const anioCompleto = 2000 + anio2;

    if (
      anioCompleto < anioActual ||
      (anioCompleto === anioActual && mes < mesActual)
    ) {
      return `Tarjeta vencida (${limpio}). Ingresa una fecha igual o posterior a ${String(mesActual).padStart(2, '0')}/${String(anioActual).slice(-2)}.`;
    }

    if (anioCompleto > anioActual + 15) {
      return `Año de vencimiento no válido (${anioCompleto}). Verifica el año de tu tarjeta.`;
    }

    return '';
  }

  obtenerErrorCvv(valor: string): string {
    if (valor.includes('-')) {
      return 'El CVV no puede ser negativo.';
    }

    const limpio = valor.trim();
    if (!limpio) {
      return 'El código de seguridad CVV es obligatorio.';
    }

    if (!/^\d{3,4}$/.test(limpio)) {
      return 'El CVV debe tener 3 o 4 dígitos numéricos positivos.';
    }

    if (Number(limpio) <= 0 || /^0+$/.test(limpio)) {
      return 'El CVV no puede ser cero ni negativo.';
    }

    const digitosTarjeta = this.numeroTarjeta.replace(/\D/g, '');
    if (digitosTarjeta.startsWith('3') && limpio.length !== 4) {
      return 'Las tarjetas American Express requieren un CVV de 4 dígitos.';
    }

    return '';
  }

  procesarPago(): void {
    if (!this.hayAlgoPorPagar) {
      this.alertService.alertMessage(
        'Sin artículos por pagar',
        'Primero agrega un producto al carrito o selecciona una cita para pagar.'
      );
      return;
    }

    // Validación de monto positivo (jamás 0 ni negativo)
    if (!Number.isFinite(this.totalACobrar) || this.totalACobrar <= 0) {
      this.alertService.alertMessage(
        'Monto inválido',
        'El total a pagar debe ser un número positivo mayor a $0.00 MXN.'
      );
      return;
    }

    const pagandoCita = !!this.esteticaService.citaPendientePago;

    // Validar nombre completo en TODOS los métodos (Tarjeta, OXXO y SPEI)
    this.errorTitular = this.obtenerErrorTitular(this.titular);
    if (this.errorTitular) {
      this.alertService.alertMessage('Nombre no válido', this.errorTitular);
      return;
    }

    if (this.metodoElegido === 'tarjeta') {
      this.errorTarjeta = this.obtenerErrorTarjeta(this.numeroTarjeta);
      this.errorExpiracion = this.obtenerErrorExpiracion(this.expiracion);
      this.errorCvv = this.obtenerErrorCvv(this.cvv);

      if (this.errorTarjeta) {
        this.alertService.alertMessage('Tarjeta no válida', this.errorTarjeta);
        return;
      }
      if (this.errorExpiracion) {
        this.alertService.alertMessage('Vencimiento no válido', this.errorExpiracion);
        return;
      }
      if (this.errorCvv) {
        this.alertService.alertMessage('CVV no válido', this.errorCvv);
        return;
      }
    }

    this.procesando = true;
    const titularNormalizado = this.titular.trim().replace(/\s{2,}/g, ' ');

    this.esteticaService
      .procesarPagoSandbox({
        proveedor: 'Stripe Sandbox',
        metodoElegido: this.metodoElegido,
        titular: titularNormalizado,
        numeroTarjeta: this.numeroTarjeta || '4242424242424242',
        expiracion: this.expiracion,
        cvv: this.cvv,
      })
      .subscribe({
        next: (resp) => {
          this.procesando = false;
          this.reciboActual = resp;
          this.cdr.detectChanges();
          if (resp.estado === 'FALLO') {
            this.alertService.alertMessage(
              'Pago rechazado (Stripe)',
              resp.mensaje
            );
          } else if (pagandoCita) {
            this.alertService.alertMessage(
              resp.estado === 'PENDIENTE' ? 'Cita registrada (Pago pendiente)' : 'Cita confirmada',
              resp.estado === 'PENDIENTE'
                ? resp.mensaje
                : 'Tu pago vía Stripe se registró correctamente y tu cita ha sido agendada.'
            );
          } else {
            this.alertService.alertMessage(
              resp.estado === 'PENDIENTE' ? 'Pago pendiente (Stripe)' : 'Pago confirmado (Stripe)',
              resp.mensaje
            );
          }
        },
        error: () => {
          this.procesando = false;
          this.cdr.detectChanges();
          this.alertService.alertMessage(
            'Error al procesar',
            'No se pudo completar el pago en este momento.'
          );
        },
      });
  }
}
