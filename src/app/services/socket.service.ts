import { Injectable } from '@angular/core';
import { io, Socket } from 'socket.io-client';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class SocketService {
  private socket: Socket;
  private readonly url = 'http://localhost:3000';

  constructor() {
    this.socket = io(this.url);
    
    // ✅ AGREGAR LOGS DE CONEXIÓN
    this.socket.on('connect', () => {
      console.log('🔌 Socket conectado exitosamente:', this.socket.id);
    });
    
    this.socket.on('disconnect', () => {
      console.log('🔌 Socket desconectado');
    });
    
    this.socket.on('connect_error', (error) => {
      console.error('❌ Error de conexión Socket:', error);
    });
  }

  // Conectar como repartidor
  joinAsDelivery(deliveryId: number): void {
    this.socket.emit('join-delivery', deliveryId);
  }

  // Conectar como admin
  joinAsAdmin(): void {
    console.log('👨‍💼 Intentando unirse como admin...');
    this.socket.emit('join-admin');
    console.log('👨‍💼 Evento join-admin enviado');
  }

  // Enviar ubicación
  sendLocationUpdate(data: any): void {
    console.log('📡 Enviando ubicación por socket:', data);
    this.socket.emit('location-update', data);
  }

  // Escuchar actualizaciones de ubicación (para admin)
  onLocationUpdate(): Observable<any> {
    return new Observable(observer => {
      console.log('👂 Configurando listener para delivery-location-update');
      this.socket.on('delivery-location-update', (data) => {
        console.log('🔄 Socket recibió ubicación:', data);
        observer.next(data);
      });
    });
  }

  // Desconectar
  disconnect(): void {
    this.socket.disconnect();
  }
}