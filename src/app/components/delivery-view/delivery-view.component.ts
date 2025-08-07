import { Component, OnInit, AfterViewInit, OnDestroy, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser, CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { PackageService } from '../../services/package.service';
import { AuthService } from '../../services/auth.service';
import { SocketService } from '../../services/socket.service';

// PrimeNG imports
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { PanelModule } from 'primeng/panel';
import { BadgeModule } from 'primeng/badge';
import { TagModule } from 'primeng/tag';
import { DividerModule } from 'primeng/divider';
import { TooltipModule } from 'primeng/tooltip';

// Declarar Leaflet para TypeScript
declare let L: any;

@Component({
  selector: 'app-delivery-view',
  standalone: true,
  imports: [
    CommonModule, 
    FormsModule,
    // PrimeNG modules
    ButtonModule,
    CardModule,
    PanelModule,
    BadgeModule,
    TagModule,
    DividerModule,
    TooltipModule
  ],
  templateUrl: './delivery-view.component.html',
  styleUrls: ['./delivery-view.component.css']
})
export class DeliveryViewComponent implements OnInit, AfterViewInit, OnDestroy {
  private map: any;
  private deliveryPersonId: number = 0;
  private currentMarker: any;
  private deliveryMarker: any; // Agregar esta propiedad faltante
  private locationInterval: any; // Agregar esta propiedad faltante
  private currentUser: any; // Agregar esta propiedad faltante
  
  // Coordenadas exactas de la UTEQ
  private readonly UTEQ_LAT = 20.65636;
  private readonly UTEQ_LNG = -100.40507;
  
  // Estado del repartidor
  public deliveryPerson: any = {};
  public assignedPackages: any[] = [];
  public isAvailable: boolean = true;
  public currentLocation = { lat: this.UTEQ_LAT, lng: this.UTEQ_LNG };

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private packageService: PackageService,
    private authService: AuthService,
    private socketService: SocketService,
    private router: Router
  ) { }

  ngOnInit(): void {
    // Suscribirse a cambios de usuario
    this.authService.currentUser$.subscribe(user => {
      if (user) {
        this.deliveryPersonId = user.id;
        this.deliveryPerson = user;
        this.currentUser = user;
        
        // Cargar el estado inicial desde el backend
        this.isAvailable = user.status === 'available';
        
        // Unirse al room de delivery
        this.socketService.joinAsDelivery(user.id);
        
        this.loadDeliveryPersonData();
        this.loadAssignedPackages();
        this.startLocationTracking();
      } else {
        this.router.navigate(['/login']);
      }
    });
  }

  private async startLocationTracking(): Promise<void> {
    if (!('geolocation' in navigator)) {
      console.warn('⚠️ Geolocalización no disponible en este navegador');
      this.simulateLocation();
      return;
    }
  
    if (!this.currentUser) {
      console.warn('⚠️ Usuario no autenticado');
      return;
    }
  
    // ✅ Verificar permisos antes de iniciar tracking
    try {
      const permission = await navigator.permissions.query({name: 'geolocation'});
      
      if (permission.state === 'denied') {
        console.warn('⚠️ Permisos de geolocalización denegados. Usando ubicación simulada.');
        this.startSimulatedTracking();
        return;
      }
      
      console.log('🎯 Iniciando tracking de ubicación cada 10 segundos');
      
      // Limpiar interval anterior si existe
      if (this.locationInterval) {
        clearInterval(this.locationInterval);
      }
      
      // Tracking continuo cada 10 segundos
      this.locationInterval = setInterval(() => {
        this.getCurrentLocation();
      }, 10000);
      
      // Primera ubicación inmediata
      this.getCurrentLocation();
      
    } catch (error) {
      console.warn('⚠️ Error verificando permisos, usando ubicación simulada:', error);
      this.startSimulatedTracking();
    }
  }

  private startSimulatedTracking(): void {
    console.log('🎲 Iniciando tracking simulado cada 10 segundos');
    
    if (this.locationInterval) {
      clearInterval(this.locationInterval);
    }
    
    this.locationInterval = setInterval(() => {
      this.simulateLocation();
    }, 10000);
    
    // Primera ubicación simulada inmediata
    this.simulateLocation();
  }

  private getCurrentLocation(): void {
    if (!this.currentUser) {
      console.warn('⚠️ No hay usuario autenticado para enviar ubicación');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const locationData = {
          deliveryId: this.currentUser.id,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          speed: position.coords.speed || 0,
          timestamp: Date.now()
        };
        
        console.log('📍 Enviando ubicación real:', locationData);
        
        // Actualizar ubicación local
        this.currentLocation = {
          lat: position.coords.latitude,
          lng: position.coords.longitude
        };
        
        // Enviar por Socket.io
        this.socketService.sendLocationUpdate(locationData);
        
        // Actualizar marcador en mapa
        this.updateMapLocation();
      },
      (error) => {
        console.error('❌ Error obteniendo ubicación:', error);
        
        // Manejar diferentes tipos de errores
        switch(error.code) {
          case error.PERMISSION_DENIED:
            console.warn('🚫 Permisos de geolocalización denegados por el usuario');
            break;
          case error.POSITION_UNAVAILABLE:
            console.warn('📍 Ubicación no disponible');
            break;
          case error.TIMEOUT:
            console.warn('⏰ Timeout obteniendo ubicación');
            break;
          default:
            console.warn('❓ Error desconocido de geolocalización');
            break;
        }
        
        // En caso de error, usar ubicación simulada
        this.simulateLocation();
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,        // ✅ Aumentado a 15 segundos
        maximumAge: 60000      // ✅ Aumentado a 1 minuto
      }
    );
  }

  private simulateLocation(): void {
    // Simular movimiento cerca de UTEQ para testing
    const randomLat = this.UTEQ_LAT + (Math.random() - 0.5) * 0.01;
    const randomLng = this.UTEQ_LNG + (Math.random() - 0.5) * 0.01;
    
    const locationData = {
      deliveryId: this.currentUser.id,
      latitude: randomLat,
      longitude: randomLng,
      accuracy: 10,
      speed: Math.random() * 20,
      timestamp: Date.now() // Agregar timestamp
    };
    
    console.log('🎲 Simulando ubicación:', locationData);
    
    this.currentLocation = {
      lat: randomLat,
      lng: randomLng
    };
    
    this.socketService.sendLocationUpdate(locationData);
    this.updateMapLocation();
  }

  private updateMapLocation(): void {
    if (this.map && this.currentLocation) {
      // Actualizar marcador del repartidor
      if (this.deliveryMarker) {
        this.deliveryMarker.setLatLng([this.currentLocation.lat, this.currentLocation.lng]);
      } else {
        this.deliveryMarker = L.marker([this.currentLocation.lat, this.currentLocation.lng], {
          icon: L.icon({
            iconUrl: 'assets/coche.png',
            iconSize: [32, 32],
            iconAnchor: [16, 16]
          })
        })
        .addTo(this.map)
        .bindPopup('Mi ubicación actual');
      }
      
      // Centrar mapa en ubicación actual
      this.map.setView([this.currentLocation.lat, this.currentLocation.lng], 15);
    }
  }

  ngAfterViewInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.initMap();
    }
  }

  private loadDeliveryPersonData(): void {
    this.packageService.getDeliveries().subscribe({
      next: (deliveries: any[]) => {
        const currentDelivery = deliveries.find(d => d.id === this.deliveryPersonId);
        if (currentDelivery) {
          this.deliveryPerson = currentDelivery;
          // Cargar el estado de disponibilidad desde el backend
          this.isAvailable = currentDelivery.status === 'available';
          console.log('📋 Estado de disponibilidad cargado:', this.isAvailable ? 'Disponible' : 'Ocupado');
        }
      },
      error: (error: any) => {
        console.error('Error cargando datos del repartidor:', error);
      }
    });
  }

  private loadAssignedPackages(): void {
    if (!this.deliveryPersonId) {
      console.log('No hay deliveryPersonId disponible');
      return;
    }

    this.packageService.getPackages().subscribe({
      next: (packages) => {
        this.assignedPackages = packages.filter((pkg: any) => 
          pkg.delivery_person_id === this.deliveryPersonId
        );
        console.log('Paquetes asignados:', this.assignedPackages);
      },
      error: (error) => {
        console.error('Error cargando paquetes:', error);
      }
    });
  }

  private async initMap(): Promise<void> {
    try {
      // Importar Leaflet dinámicamente
      const L = await import('leaflet');
      
      // Configurar iconos por defecto
      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
        iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
      });

      // Crear mapa centrado en UTEQ - CORREGIR EL ID
      this.map = L.map('delivery-map').setView([this.UTEQ_LAT, this.UTEQ_LNG], 15);

      // Agregar capa de mapa
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors'
      }).addTo(this.map);

      console.log('✅ Mapa inicializado correctamente');
      
      // Agregar marcadores
      await this.addDeliveryPersonMarker();
      await this.addPackagesToMap();
      
    } catch (error) {
      console.error('❌ Error inicializando mapa:', error);
    }
  }

  private async addDeliveryPersonMarker(): Promise<void> {
    if (this.map) {
      try {
        const L = await import('leaflet');
        
        // Marcador del repartidor
        this.deliveryMarker = L.marker([this.currentLocation.lat, this.currentLocation.lng], {
          icon: L.icon({
            iconUrl: '/coche.png',
            iconSize: [32, 32],
            iconAnchor: [16, 16],
            popupAnchor: [0, -16]
          })
        }).addTo(this.map);
        
        this.deliveryMarker.bindPopup(`
          <b>${this.deliveryPerson.name || 'Repartidor'}</b><br>
          Estado: ${this.isAvailable ? 'Disponible' : 'Ocupado'}<br>
          Ubicación actual
        `);
        
      } catch (error) {
        console.error('Error agregando marcador del repartidor:', error);
      }
    }
  }

  private async addPackagesToMap(): Promise<void> {
    if (this.map && this.assignedPackages.length > 0) {
      try {
        const L = await import('leaflet');
        
        this.assignedPackages.forEach(pkg => {
          if (pkg.recipient_address) {
            // Por ahora usar coordenadas aleatorias cerca de UTEQ
            const lat = this.UTEQ_LAT + (Math.random() - 0.5) * 0.02;
            const lng = this.UTEQ_LNG + (Math.random() - 0.5) * 0.02;
            
            const marker = L.marker([lat, lng]).addTo(this.map);
            marker.bindPopup(`
              <b>Paquete #${pkg.id}</b><br>
              Destinatario: ${pkg.recipient_name}<br>
              Dirección: ${pkg.recipient_address}<br>
              Estado: ${pkg.status}
            `);
          }
        });
        
      } catch (error) {
        console.error('Error agregando paquetes al mapa:', error);
      }
    }
  }

  public toggleAvailability(): void {
    const newStatus = this.isAvailable ? 'busy' : 'available';
    
    // Actualizar en el backend
    this.packageService.updateDeliveryStatus(this.deliveryPersonId, newStatus).subscribe({
      next: (response) => {
        // Solo actualizar el estado local si el backend confirma el cambio
        this.isAvailable = !this.isAvailable;
        console.log('✅ Estado cambiado exitosamente a:', this.isAvailable ? 'Disponible' : 'Ocupado');
        
        // Actualizar el popup del marcador si existe
        if (this.deliveryMarker) {
          this.deliveryMarker.setPopupContent(`
            <b>${this.deliveryPerson.name || 'Repartidor'}</b><br>
            Estado: ${this.isAvailable ? 'Disponible' : 'Ocupado'}<br>
            Ubicación actual
          `);
        }
      },
      error: (error) => {
        console.error('❌ Error actualizando estado:', error);
        alert('Error al actualizar el estado. Inténtalo de nuevo.');
      }
    });
  }

  public moveToRandomLocation(): void {
    // Simular movimiento para testing
    this.simulateLocation();
  }

  public updatePackageStatus(packageId: number, status: string): void {
    this.packageService.updatePackageStatus(packageId, status).subscribe({
      next: (updatedPackage) => {
        console.log('Estado del paquete actualizado:', updatedPackage);
        this.loadAssignedPackages(); // Recargar paquetes
      },
      error: (error) => {
        console.error('Error actualizando estado:', error);
      }
    });
  }

  public refreshData(): void {
    this.loadAssignedPackages();
  }

  public logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  ngOnDestroy(): void {
    // Limpiar interval de ubicación
    if (this.locationInterval) {
      clearInterval(this.locationInterval);
      console.log('🛑 Tracking de ubicación detenido');
    }
    
    // Desconectar socket
    this.socketService.disconnect();
    console.log('🔌 Socket desconectado');
  }

  // Mover estos métodos DENTRO de la clase
  public getStatusClass(status: string): string {
    switch (status) {
      case 'pending': return 'status-pending';
      case 'assigned': return 'status-assigned';
      case 'in_transit': return 'status-transit';
      case 'delivered': return 'status-delivered';
      case 'returned': return 'status-returned';
      case 'cancelled': return 'status-cancelled';
      default: return '';
    }
  }

  public getStatusText(status: string): string {
    switch (status) {
      case 'pending': return 'Pendiente';
      case 'assigned': return 'Asignado';
      case 'in_transit': return 'En Tránsito';
      case 'delivered': return 'Entregado';
      case 'returned': return 'Regresado';
      case 'cancelled': return 'Cancelado';
      default: return status;
    }
  }

  public getStatusSeverity(status: string): 'success' | 'info' | 'warning' | 'danger' {
    switch (status) {
      case 'delivered': return 'success';
      case 'in_transit': return 'info';
      case 'assigned': return 'warning';
      case 'pending': return 'warning';
      case 'returned': return 'danger';
      case 'cancelled': return 'danger';
      default: return 'info';
    }
  }

  public getStatusIcon(status: string): string {
    switch (status) {
      case 'pending': return 'pi pi-clock';
      case 'assigned': return 'pi pi-user';
      case 'in_transit': return 'pi pi-truck';
      case 'delivered': return 'pi pi-check-circle';
      case 'returned': return 'pi pi-undo';
      case 'cancelled': return 'pi pi-times-circle';
      default: return 'pi pi-info-circle';
    }
  }
}