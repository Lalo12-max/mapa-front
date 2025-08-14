import { Component, OnInit, AfterViewInit, Inject, PLATFORM_ID, OnDestroy } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { PackageService } from '../../services/package.service';
import { SocketService } from '../../services/socket.service';

@Component({
  selector: 'app-map',
  standalone: true,
  templateUrl: './map.component.html',
  styleUrls: ['./map.component.css']
})
export class MapComponent implements OnInit, AfterViewInit, OnDestroy {
  private map: any;
  private deliveryPersons: any[] = [];
  private packages: any[] = [];
  private deliveryMarkers: Map<number, any> = new Map();
  private packageMarkers: Map<number, any> = new Map(); // Nuevo Map para rastrear marcadores de paquetes
  
  private readonly UTEQ_LAT = 20.65636;
  private readonly UTEQ_LNG = -100.40507;

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private packageService: PackageService,
    private socketService: SocketService 
  ) { }

  ngOnInit(): void {
    this.socketService.joinAsAdmin();
    
    this.socketService.onLocationUpdate().subscribe((locationData) => {
      console.log('📍 Nueva ubicación recibida en mapa:', locationData);
      this.updateDeliveryMarkerRealTime(locationData);
    });
    
    this.loadData();
  }

  ngAfterViewInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.initMap();
    }
  }

  private updateDeliveryMarkerRealTime(locationData: any): void {
    if (!this.map) return;
    
    console.log('🔄 Actualizando marcador en mapa admin:', locationData);
    console.log('📍 Marcadores disponibles:', Array.from(this.deliveryMarkers.keys()));
    
    const { deliveryId, latitude, longitude, timestamp } = locationData;
    
    if (this.deliveryMarkers.has(deliveryId)) {
      console.log('✅ Marcador encontrado, actualizando posición');
      const marker = this.deliveryMarkers.get(deliveryId);
      marker.setLatLng([latitude, longitude]);
      
      marker.setPopupContent(`
        <div style="text-align: center;">
          <h4>🚗 Repartidor #${deliveryId}</h4>
          <p><strong>Estado:</strong> <span style="color: green;">En línea</span></p>
          <p><strong>Última actualización:</strong> ${new Date(timestamp).toLocaleTimeString()}</p>
          <p><strong>Ubicación:</strong> ${latitude.toFixed(4)}, ${longitude.toFixed(4)}</p>
        </div>
      `);
    } else {
      console.log('❌ Marcador no encontrado, creando nuevo');
      this.createRealtimeDeliveryMarker(deliveryId, latitude, longitude, timestamp);
    }
  }

  private async createRealtimeDeliveryMarker(deliveryId: number, lat: number, lng: number, timestamp: string): Promise<void> {
    const L = await import('leaflet');
    
    const carIcon = L.icon({
      iconUrl: '/coche.png',
      iconSize: [40, 40],
      iconAnchor: [20, 20],
      popupAnchor: [0, -20]
    });

    const marker = L.marker([lat, lng], { icon: carIcon })
      .addTo(this.map)
      .bindPopup(`
        <div style="text-align: center;">
          <h4>🚗 Repartidor #${deliveryId}</h4>
          <p><strong>Estado:</strong> <span style="color: green;">En línea</span></p>
          <p><strong>Última actualización:</strong> ${new Date(timestamp).toLocaleTimeString()}</p>
          <p><strong>Ubicación:</strong> ${lat.toFixed(4)}, ${lng.toFixed(4)}</p>
        </div>
      `);

    this.deliveryMarkers.set(deliveryId, marker);
  }

  private loadData(): void {
    this.packageService.getDeliveries().subscribe({
      next: (deliveries) => {
        this.deliveryPersons = deliveries;
        console.log('Repartidores cargados:', this.deliveryPersons);
        if (this.map) {
          this.addDeliveryPersonsToMap();
        }
      },
      error: (error) => {
        console.error('Error cargando repartidores:', error);
      }
    });

    this.packageService.getPackages().subscribe({
      next: (packages) => {
        this.packages = packages;
        console.log('Paquetes cargados:', this.packages);
        if (this.map) {
          this.addPackagesToMap();
        }
      },
      error: (error) => {
        console.error('Error cargando paquetes:', error);
      }
    });
  }

  private async initMap(): Promise<void> {
    const L = await import('leaflet');
    
    const iconRetinaUrl = 'assets/marker-icon-2x.png';
    const iconUrl = 'assets/marker-icon.png';
    const shadowUrl = 'assets/marker-shadow.png';
    const iconDefault = L.icon({
      iconRetinaUrl,
      iconUrl,
      shadowUrl,
      iconSize: [25, 41],
      iconAnchor: [12, 41],
      popupAnchor: [1, -34],
      tooltipAnchor: [16, -28],
      shadowSize: [41, 41]
    });
    L.Marker.prototype.options.icon = iconDefault;

    this.map = L.map('map').setView([this.UTEQ_LAT, this.UTEQ_LNG], 15); 

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors'
    }).addTo(this.map);

    L.marker([this.UTEQ_LAT, this.UTEQ_LNG])
      .addTo(this.map)
      .bindPopup(`
        <div style="text-align: center;">
          <h4>🎓 Universidad Tecnológica de Querétaro (UTEQ)</h4>
          <p><strong>Coordenadas exactas:</strong></p>
          <p>Lat: ${this.UTEQ_LAT}° N</p>
          <p>Lng: ${this.UTEQ_LNG}° O</p>
        </div>
      `)
      .openPopup();

    if (this.deliveryPersons.length > 0) {
      this.addDeliveryPersonsToMap();
    }
    if (this.packages.length > 0) {
      this.addPackagesToMap();
    }
  }

  private async addDeliveryPersonsToMap(): Promise<void> {
    if (!this.map) return;

    const L = await import('leaflet');

    const carIcon = L.icon({
      iconUrl: '/coche.png', 
      iconSize: [40, 40],
      iconAnchor: [20, 20],
      popupAnchor: [0, -20]
    });

    this.deliveryPersons.forEach((delivery, index) => {
      const randomLat = this.UTEQ_LAT + (Math.random() - 0.5) * 0.03; 
      const randomLng = this.UTEQ_LNG + (Math.random() - 0.5) * 0.03; 
  
      const marker = L.marker([randomLat, randomLng], { icon: carIcon })
        .addTo(this.map)
        .bindPopup(`
          <div style="text-align: center;">
            <h4>🚗 ${delivery.name}</h4>
            <p><strong>Teléfono:</strong> ${delivery.phone}</p>
            <p><strong>Estado:</strong> <span style="color: green;">Disponible</span></p>
            <p><strong>Zona:</strong> Cerca de UTEQ</p>
            <p><strong>Ubicación:</strong> ${randomLat.toFixed(4)}, ${randomLng.toFixed(4)}</p>
          </div>
        `);
  
      // IMPORTANTE: Guardar el marcador con el ID del delivery
      this.deliveryMarkers.set(delivery.id, marker);
    });
  }

  private async addPackagesToMap(): Promise<void> {
    if (!this.map) return;

    const L = await import('leaflet');

    // Limpiar marcadores existentes
    this.packageMarkers.forEach(marker => {
      this.map.removeLayer(marker);
    });
    this.packageMarkers.clear();

    const packageIcon = L.icon({
      iconUrl: 'assets/marker-icon.png',
      iconSize: [25, 41],
      iconAnchor: [12, 41],
      popupAnchor: [1, -34],
      shadowUrl: 'assets/marker-shadow.png',
      shadowSize: [41, 41]
    });

    this.packages.forEach(pkg => {
      // Usar el ID del paquete para calcular posición fija (NO el índice del array)
      // Esto garantiza que cada paquete siempre tenga la misma posición
      const offsetLat = Math.floor((pkg.id - 1) / 5) * 0.01; // Filas cada 0.01 grados
      const offsetLng = ((pkg.id - 1) % 5) * 0.01; // Columnas cada 0.01 grados
      
      const fixedLat = this.UTEQ_LAT + offsetLat;
      const fixedLng = this.UTEQ_LNG + offsetLng;
  
      let statusColor = '#007bff'; 
      switch(pkg.status) {
        case 'pending': statusColor = '#ffc107'; break; 
        case 'in_transit': statusColor = '#17a2b8'; break; 
        case 'delivered': statusColor = '#28a745'; break; 
        case 'cancelled': statusColor = '#dc3545'; break; 
      }
  
      const marker = L.marker([fixedLat, fixedLng], { icon: packageIcon })
        .addTo(this.map)
        .bindPopup(`
          <div style="text-align: center;">
            <h4>📦 Paquete #${pkg.id}</h4>
            <p><strong>Destinatario:</strong> ${pkg.recipient}</p>
            <p><strong>Dirección:</strong> ${pkg.address}</p>
            <p><strong>Repartidor:</strong> ${pkg.delivery_person_name || 'No asignado'}</p>
            <p><strong>Estado:</strong> <span style="color: ${statusColor}; font-weight: bold;">${pkg.status}</span></p>
            <p><strong>Zona:</strong> Querétaro</p>
            <p><strong>Fecha:</strong> ${new Date(pkg.created_at).toLocaleDateString()}</p>
          </div>
        `);
      
      // Guardar el marcador en el Map
      this.packageMarkers.set(pkg.id, marker);
    });
  }
  
  // Nuevo método para eliminar un marcador específico
  public removePackageMarker(packageId: number): void {
    if (this.packageMarkers.has(packageId)) {
      const marker = this.packageMarkers.get(packageId);
      this.map.removeLayer(marker);
      this.packageMarkers.delete(packageId);
      console.log(`📍 Marcador del paquete #${packageId} eliminado del mapa`);
    }
  }

  public refreshMapData(): void {
    this.loadData();
  }
  
  ngOnDestroy(): void {
    this.deliveryMarkers.clear();
    this.packageMarkers.clear(); // Limpiar también los marcadores de paquetes
  }
}