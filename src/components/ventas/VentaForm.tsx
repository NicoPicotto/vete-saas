import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ventaSchema, type VentaFormValues } from "@/lib/schemas";
import type { Producto, MetodoPago } from "@/lib/types";
import { fechaToInput, parseFechaDB, formatMonto, formatCantidad } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
   Card,
   CardContent,
   CardHeader,
   CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
   Select,
   SelectContent,
   SelectItem,
   SelectTrigger,
   SelectValue,
} from "@/components/ui/select";
import {
   Combobox,
   ComboboxContent,
   ComboboxEmpty,
   ComboboxInput,
   ComboboxItem,
   ComboboxList,
} from "@/components/ui/combobox";
import {
   Table,
   TableBody,
   TableCell,
   TableHead,
   TableHeader,
   TableRow,
} from "@/components/ui/table";
import {
   Dialog,
   DialogContent,
   DialogHeader,
   DialogTitle,
   DialogFooter,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, Trash2, ShoppingCart, UserPlus, PenLine } from "lucide-react";
import { useClientes, useCreateCliente } from "@/hooks/useClientes";
import { useProductos } from "@/hooks/useProductos";
import { useClinica } from "@/hooks/useClinica";
import {
   calcularRecargo,
   calcularDescuento,
   etiquetaMetodoPago,
   formatPorcentaje,
   porcentajeRecargo,
   RECARGOS_POR_DEFECTO,
} from "@/lib/ventas";
import { ClienteForm } from "@/components/clientes/ClienteForm";

interface CartItem {
   tipo: "producto" | "personalizado";
   producto?: Producto;
   // Para ítems personalizados:
   nombre?: string;
   precioPersonalizado?: number;
   // Compartido:
   cantidad: number;
   // ID único para manejo del carrito
   _id: string;
}

interface ItemPersonalizadoForm {
   nombre: string;
   precio: number;
   cantidadStr: string;
}

interface VentaFormProps {
   onSubmit: (data: VentaFormValues) => void;
   isSubmitting?: boolean;
   initialClienteId?: string; // Cliente prellenado (desde ClienteDetail)
   readonlyCliente?: boolean; // Si true, no se puede cambiar el cliente
   onCancel?: () => void; // Función personalizada de cancelación (para Dialog)
   showCancelButton?: boolean; // Mostrar botón cancelar (default: true)
}

export function VentaForm({
   onSubmit,
   isSubmitting,
   initialClienteId,
   readonlyCliente = false,
   onCancel,
   showCancelButton = true,
}: VentaFormProps) {
   const { data: clientes = [] } = useClientes();
   const { data: productos = [] } = useProductos();
   const { data: clinica } = useClinica({ refetchOnWindowFocus: true });
   const createClienteMutation = useCreateCliente();

   const [crearClienteOpen, setCrearClienteOpen] = useState(false);
   const [cart, setCart] = useState<CartItem[]>([]);
   const [selectedProductoId, setSelectedProductoId] = useState("");
   const [cantidadStr, setCantidadStr] = useState("1");
   const [productoComboOpen, setProductoComboOpen] = useState(false);

   // Estado del descuento
   const [aplicarDescuento, setAplicarDescuento] = useState(false);
   const [descuentoTipo, setDescuentoTipo] = useState<"$" | "%">("%");
   const [descuentoValor, setDescuentoValor] = useState(0);

   // Estado del dialog de ítem personalizado
   const [itemPersonalizadoOpen, setItemPersonalizadoOpen] = useState(false);
   const [itemPersonalizado, setItemPersonalizado] =
      useState<ItemPersonalizadoForm>({ nombre: "", precio: 0, cantidadStr: "1" });

   const {
      register,
      handleSubmit,
      formState: { errors },
      setValue,
      watch,
   } = useForm<VentaFormValues>({
      resolver: zodResolver(ventaSchema),
      defaultValues: {
         clienteId: initialClienteId || "",
         fecha: new Date(),
         metodoPago: "Contado", // Contado por defecto
         notas: "",
         items: [],
         pagoCompleto: true, // Checked por defecto
      },
   });

   const clienteId = watch("clienteId");
   const metodoPago = watch("metodoPago");
   const pagoCompleto = watch("pagoCompleto");

   // Buscar cliente actual para mostrar nombre
   const clienteActual = clientes.find((c) => c.id === clienteId);

   // Preparar items para combobox de clientes (value usado para búsqueda)
   const clientesItems = clientes.map((c) => ({
      value: `${c.nombre} ${c.apellido} ${c.telefono}`.toLowerCase(),
      label: `${c.nombre} ${c.apellido} - ${c.telefono}`,
      id: c.id,
   }));

   // Preparar items para combobox de productos
   const productosItems = productos
      .filter((p) => p.cantidadExistente > 0)
      .map((p) => ({
         value: `${p.nombre} ${p.categoria}`.toLowerCase(),
         label: `${p.nombre} - ${formatMonto(p.precioVenta)} (Stock: ${formatCantidad(p.cantidadExistente)})`,
         id: p.id,
      }));

   // Sync cart to form items whenever cart changes
   useEffect(() => {
      const items = cart.map((item) => {
         if (item.tipo === "producto" && item.producto) {
            return {
               productoId: item.producto.id,
               cantidad: item.cantidad,
               precioUnitario: item.producto.precioVenta,
            };
         } else {
            return {
               nombre: item.nombre,
               cantidad: item.cantidad,
               precioUnitario: item.precioPersonalizado ?? 0,
            };
         }
      });
      setValue("items", items);
   }, [cart, setValue]);

   // Agregar producto del inventario al carrito
   const handleAddToCart = () => {
      const cantidad = parseFloat(cantidadStr);
      if (!selectedProductoId || isNaN(cantidad) || cantidad <= 0) return;

      const producto = productos.find((p) => p.id === selectedProductoId);
      if (!producto) return;

      // Verificar stock disponible
      if (cantidad > producto.cantidadExistente) {
         toast.error(
            `Stock insuficiente. Solo hay ${formatCantidad(producto.cantidadExistente)} unidades disponibles.`,
         );
         return;
      }

      // Verificar si ya está en el carrito
      const existingItemIndex = cart.findIndex(
         (item) => item.tipo === "producto" && item.producto?.id === producto.id,
      );

      if (existingItemIndex >= 0) {
         const newCart = [...cart];
         const newCantidad = newCart[existingItemIndex].cantidad + cantidad;

         if (newCantidad > producto.cantidadExistente) {
            toast.error(
               `Stock insuficiente. Solo hay ${formatCantidad(producto.cantidadExistente)} unidades disponibles.`,
            );
            return;
         }

         newCart[existingItemIndex].cantidad = newCantidad;
         setCart(newCart);
      } else {
         setCart([
            ...cart,
            { tipo: "producto", producto, cantidad, _id: crypto.randomUUID() },
         ]);
      }

      setSelectedProductoId("");
      setCantidadStr("1");
   };

   // Agregar ítem personalizado al carrito
   const handleAddItemPersonalizado = () => {
      const cantidad = parseFloat(itemPersonalizado.cantidadStr);
      if (!itemPersonalizado.nombre.trim()) return;
      if (itemPersonalizado.precio <= 0) return;
      if (isNaN(cantidad) || cantidad <= 0) return;

      setCart([
         ...cart,
         {
            tipo: "personalizado",
            nombre: itemPersonalizado.nombre.trim(),
            precioPersonalizado: itemPersonalizado.precio,
            cantidad,
            _id: crypto.randomUUID(),
         },
      ]);

      // Resetear y cerrar
      setItemPersonalizado({ nombre: "", precio: 0, cantidadStr: "1" });
      setItemPersonalizadoOpen(false);
   };

   // Obtener precio unitario de un ítem del carrito
   const getPrecioUnitario = (item: CartItem) => {
      return item.tipo === "producto"
         ? (item.producto?.precioVenta ?? 0)
         : (item.precioPersonalizado ?? 0);
   };

   // Obtener nombre de un ítem del carrito
   const getNombreItem = (item: CartItem) => {
      return item.tipo === "producto" ? (item.producto?.nombre ?? "") : (item.nombre ?? "");
   };

   // Eliminar ítem del carrito por su _id único
   const handleRemoveFromCart = (id: string) => {
      setCart(cart.filter((item) => item._id !== id));
   };

   // Calcular subtotal (sin recargo)
   const subtotal = cart.reduce(
      (acc, item) => acc + getPrecioUnitario(item) * item.cantidad,
      0,
   );

   // Recargo según método de pago y los porcentajes de la clínica.
   // Es sólo la vista previa: crear_venta aplica el porcentaje guardado en la base.
   const recargos = clinica ?? RECARGOS_POR_DEFECTO;
   const porcentajeMetodo = porcentajeRecargo(metodoPago, recargos);
   const recargo = calcularRecargo(subtotal, porcentajeMetodo);

   // Calcular descuento en tiempo real
   const descuentoCalculado = aplicarDescuento
      ? calcularDescuento(subtotal, descuentoTipo, descuentoValor)
      : 0;

   // Calcular total final (subtotal + recargo - descuento)
   const total = subtotal + recargo - descuentoCalculado;

   // Validación del descuento: no puede superar el 100% ni dejar el total en negativo.
   // Con cliente, el total debe ser > 0 porque genera una deuda (items_pago.monto > 0).
   const errorDescuento = !aplicarDescuento
      ? null
      : descuentoTipo === "%" && descuentoValor > 100
        ? "El descuento no puede superar el 100%."
        : descuentoCalculado > subtotal + recargo
          ? "El descuento no puede ser mayor que el total de la venta."
          : clienteId && cart.length > 0 && Math.round(total) <= 0
            ? "Con cliente, el total debe ser mayor a $0."
            : null;

   // Crear cliente rápido desde la venta y auto-seleccionarlo
   const handleCrearCliente = (
      data: import("@/lib/schemas").ClienteFormValues,
   ) => {
      createClienteMutation.mutate(data, {
         onSuccess: (newCliente) => {
            setValue("clienteId", newCliente.id);
            setCrearClienteOpen(false);
         },
      });
   };

   // Enviar formulario
   const handleFormSubmit = (data: VentaFormValues) => {
      if (cart.length === 0) {
         toast.error("Debes agregar al menos un producto a la venta.");
         return;
      }
      if (errorDescuento) return;

      const items = cart.map((item) => {
         if (item.tipo === "producto" && item.producto) {
            return {
               productoId: item.producto.id,
               cantidad: item.cantidad,
               precioUnitario: item.producto.precioVenta,
            };
         } else {
            return {
               nombre: item.nombre,
               cantidad: item.cantidad,
               precioUnitario: item.precioPersonalizado ?? 0,
            };
         }
      });

      onSubmit({ ...data, items, descuento: descuentoCalculado });
   };

   return (
      <>
         <form onSubmit={handleSubmit(handleFormSubmit)} className='space-y-6'>
            <Card>
               <CardHeader>
                  <CardTitle>Información de la Venta</CardTitle>
               </CardHeader>
               <CardContent className='space-y-6'>
                  {/* Grid 2 columnas para Cliente y Fecha */}
                  <div className='grid md:grid-cols-2 gap-4'>
                     {/* Cliente */}
                     <div className='space-y-2 self-end'>
                        <div className='flex items-center justify-between'>
                           <Label htmlFor='clienteId'>Cliente (opcional)</Label>
                           {!readonlyCliente && (
                              <Button
                                 type='button'
                                 variant='link'
                                 size='sm'
                                 onClick={() => setCrearClienteOpen(true)}
                                 className='h-auto gap-1 p-0 text-xs'
                              >
                                 <UserPlus className='h-3 w-3' />
                                 Nuevo cliente
                              </Button>
                           )}
                        </div>
                        <p className='text-xs text-muted-foreground'>
                           Deja en blanco para ventas al paso (sin cliente)
                        </p>
                        {readonlyCliente && clienteActual ? (
                           <div className='flex items-center gap-2 p-3 bg-muted rounded-md border'>
                              <span className='font-medium'>
                                 {clienteActual.nombre} {clienteActual.apellido}
                              </span>
                              <span className='text-muted-foreground'>
                                 - {clienteActual.telefono}
                              </span>
                           </div>
                        ) : (
                           <Combobox
                              items={clientesItems}
                              value={
                                 clienteActual
                                    ? `${clienteActual.nombre} ${clienteActual.apellido} - ${clienteActual.telefono}`
                                    : ""
                              }
                              onValueChange={(value) => {
                                 const selectedCliente = clientesItems.find(
                                    (item) => item.label === value,
                                 );
                                 setValue(
                                    "clienteId",
                                    selectedCliente?.id || "",
                                 );
                              }}
                           >
                              <ComboboxInput
                                 className='mb-0'
                                 placeholder='Buscar cliente (opcional)...'
                              />
                              <ComboboxContent>
                                 <ComboboxEmpty>
                                    No se encontró ningún cliente.
                                 </ComboboxEmpty>
                                 <ComboboxList>
                                    {(item) => (
                                       <ComboboxItem
                                          key={item.id}
                                          value={item.label}
                                       >
                                          {item.label}
                                       </ComboboxItem>
                                    )}
                                 </ComboboxList>
                              </ComboboxContent>
                           </Combobox>
                        )}
                        {errors.clienteId && (
                           <p className='text-sm text-red-500'>
                              {errors.clienteId.message}
                           </p>
                        )}
                     </div>

                     {/* Fecha */}
                     <div className='space-y-2 self-end'>
                        <Label htmlFor='fecha'>Fecha *</Label>
                        <Input
                           id='fecha'
                           type='date'
                           defaultValue={fechaToInput(new Date())}
                           onChange={(e) =>
                              setValue("fecha", parseFechaDB(e.target.value))
                           }
                        />
                        {errors.fecha && (
                           <p className='text-sm text-red-500'>
                              {errors.fecha.message}
                           </p>
                        )}
                     </div>
                  </div>

                  {/* Grid 2 columnas para Método de Pago y Pago Completo */}
                  <div className='grid md:grid-cols-2 gap-4'>
                     {/* Método de Pago */}
                     <div className='space-y-2 self-end'>
                        <Label htmlFor='metodoPago'>Método de Pago *</Label>
                        <Select
                           value={metodoPago}
                           onValueChange={(value) =>
                              setValue("metodoPago", value as MetodoPago)
                           }
                        >
                           <SelectTrigger className='w-full mb-0'>
                              <SelectValue placeholder='Seleccionar método de pago' />
                           </SelectTrigger>
                           <SelectContent>
                              {(["Contado", "Débito", "Crédito"] as const).map(
                                 (metodo) => (
                                    <SelectItem key={metodo} value={metodo}>
                                       {etiquetaMetodoPago(
                                          metodo,
                                          porcentajeRecargo(metodo, recargos),
                                       )}
                                    </SelectItem>
                                 ),
                              )}
                           </SelectContent>
                        </Select>
                        <p className='text-xs text-muted-foreground'>
                           Los recargos se cambian en{" "}
                           <Link
                              to='/configuracion'
                              target='_blank'
                              rel='noopener'
                              className='underline underline-offset-2 hover:text-foreground'
                           >
                              Configuración
                           </Link>
                           .
                        </p>
                        {errors.metodoPago && (
                           <p className='text-sm text-red-500'>
                              {errors.metodoPago.message}
                           </p>
                        )}
                     </div>

                  </div>

                  {/* Descuento */}
                  <div className='space-y-3'>
                     <div className='flex items-center space-x-2'>
                        <Checkbox
                           id='aplicarDescuento'
                           checked={aplicarDescuento}
                           onCheckedChange={(checked) => {
                              setAplicarDescuento(checked as boolean);
                              if (!checked) setDescuentoValor(0);
                           }}
                        />
                        <Label
                           htmlFor='aplicarDescuento'
                           className='cursor-pointer font-medium'
                        >
                           Aplicar descuento
                        </Label>
                     </div>
                     {aplicarDescuento && (
                        <div className='flex items-center gap-3'>
                           <Select
                              value={descuentoTipo}
                              onValueChange={(v) =>
                                 setDescuentoTipo(v as "$" | "%")
                              }
                           >
                              <SelectTrigger className='w-[35%]'>
                                 <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                 <SelectItem value='%'>% Porcentaje</SelectItem>
                                 <SelectItem value='$'>$ Monto fijo</SelectItem>
                              </SelectContent>
                           </Select>
                           <Input
                              type='number'
                              min='0'
                              max={descuentoTipo === "%" ? "100" : undefined}
                              step='any'
                              value={descuentoValor || ""}
                              onChange={(e) =>
                                 setDescuentoValor(
                                    parseFloat(e.target.value) || 0,
                                 )
                              }
                              placeholder={
                                 descuentoTipo === "%" ? "Ej: 10" : "Ej: 500"
                              }
                              className='w-[13%]'
                           />
                           {descuentoTipo === "%" && descuentoValor > 0 && (
                              <span className='text-sm text-muted-foreground'>
                                 = {formatMonto(descuentoCalculado)}
                              </span>
                           )}
                        </div>
                     )}
                     {errorDescuento && (
                        <p className='text-sm text-destructive'>{errorDescuento}</p>
                     )}
                  </div>

                  <div className='space-y-2'>
                     <Label htmlFor='notas'>Notas (opcional)</Label>
                     <Textarea
                        id='notas'
                        {...register("notas")}
                        placeholder='Observaciones sobre la venta'
                        rows={3}
                     />
                     {errors.notas && (
                        <p className='text-sm text-red-500'>
                           {errors.notas.message}
                        </p>
                     )}
                  </div>
               </CardContent>
            </Card>

            <Card>
               <CardHeader>
                  <CardTitle>Productos de la Venta</CardTitle>
               </CardHeader>
               <CardContent className='space-y-4'>
                  {/* Selector de productos del inventario */}
                  <div className='grid grid-cols-[1fr_100px_auto] gap-4 items-end'>
                     <div className='flex flex-col gap-2'>
                        <Label htmlFor='producto'>Producto del inventario</Label>
                        <Combobox
                           items={productosItems}
                           value={
                              selectedProductoId
                                 ? productosItems.find(
                                      (p) => p.id === selectedProductoId,
                                   )?.label || ""
                                 : ""
                           }
                           onValueChange={(value) => {
                              const selectedProducto = productosItems.find(
                                 (item) => item.label === value,
                              );
                              setSelectedProductoId(
                                 selectedProducto?.id || "",
                              );
                           }}
                           onOpenChange={setProductoComboOpen}
                        >
                           <ComboboxInput
                              placeholder='Buscar producto...'
                              onKeyDown={(e) => {
                                 if (e.key === "Enter") {
                                    e.preventDefault();
                                    if (!productoComboOpen && selectedProductoId) {
                                       handleAddToCart();
                                    }
                                 }
                              }}
                           />
                           <ComboboxContent>
                              <ComboboxEmpty>
                                 No se encontró ningún producto.
                              </ComboboxEmpty>
                              <ComboboxList>
                                 {(item) => (
                                    <ComboboxItem
                                       key={item.id}
                                       value={item.label}
                                    >
                                       {item.label}
                                    </ComboboxItem>
                                 )}
                              </ComboboxList>
                           </ComboboxContent>
                        </Combobox>
                     </div>

                     <div className='space-y-2'>
                        <Label htmlFor='cantidad'>Cantidad</Label>
                        <Input
                           id='cantidad'
                           type='number'
                           min='0.001'
                           step='any'
                           value={cantidadStr}
                           onChange={(e) => setCantidadStr(e.target.value)}
                           onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                 e.preventDefault();
                                 handleAddToCart();
                              }
                           }}
                        />
                     </div>

                     <Button
                        type='button'
                        onClick={handleAddToCart}
                        disabled={!selectedProductoId}
                     >
                        <Plus className='mr-2 h-4 w-4' />
                        Agregar
                     </Button>
                  </div>

                  {/* Botón ítem personalizado */}
                  <div className='flex items-center gap-2'>
                     <div className='flex-1 border-t border-dashed' />
                     <Button
                        type='button'
                        variant='outline'
                        size='sm'
                        onClick={() => setItemPersonalizadoOpen(true)}
                        className='text-muted-foreground hover:text-foreground shrink-0'
                     >
                        <PenLine className='h-4 w-4 mr-2' />
                        Ítem personalizado
                     </Button>
                     <div className='flex-1 border-t border-dashed' />
                  </div>

                  {/* Carrito */}
                  {cart.length === 0 ? (
                     <div className='text-center py-8 text-muted-foreground border-2 border-dashed rounded-lg'>
                        <ShoppingCart className='h-12 w-12 mx-auto mb-2 opacity-50' />
                        <p>El carrito está vacío</p>
                        <p className='text-sm'>
                           Agrega productos para crear la venta
                        </p>
                     </div>
                  ) : (
                     <div className='border rounded-lg overflow-hidden'>
                        <Table>
                           <TableHeader>
                              <TableRow>
                                 <TableHead>Producto</TableHead>
                                 <TableHead>Categoría</TableHead>
                                 <TableHead className='text-right'>
                                    Precio Unit.
                                 </TableHead>
                                 <TableHead className='text-center'>
                                    Cantidad
                                 </TableHead>
                                 <TableHead className='text-right'>
                                    Subtotal
                                 </TableHead>
                                 <TableHead className='text-right'>
                                    Acción
                                 </TableHead>
                              </TableRow>
                           </TableHeader>
                           <TableBody>
                              {cart.map((item) => (
                                 <TableRow key={item._id}>
                                    <TableCell className='font-medium'>
                                       {getNombreItem(item)}
                                    </TableCell>
                                    <TableCell>
                                       {item.tipo === "producto" ? (
                                          <Badge variant='outline'>
                                             {item.producto?.categoria}
                                          </Badge>
                                       ) : (
                                          <Badge
                                             variant='outline'
                                             className='border-dashed text-muted-foreground'
                                          >
                                             Personalizado
                                          </Badge>
                                       )}
                                    </TableCell>
                                    <TableCell className='text-right'>
                                       {formatMonto(getPrecioUnitario(item))}
                                    </TableCell>
                                    <TableCell className='text-center'>
                                       {formatCantidad(item.cantidad)}
                                    </TableCell>
                                    <TableCell className='text-right font-semibold'>
                                       $
                                       {getPrecioUnitario(item) * item.cantidad}
                                    </TableCell>
                                    <TableCell className='text-right'>
                                       <Button
                                          variant='ghost'
                                          size='sm'
                                          onClick={() =>
                                             handleRemoveFromCart(item._id)
                                          }
                                       >
                                          <Trash2 className='h-4 w-4 text-destructive' />
                                       </Button>
                                    </TableCell>
                                 </TableRow>
                              ))}
                              {/* Subtotal */}
                              <TableRow>
                                 <TableCell
                                    colSpan={4}
                                    className='text-right font-medium'
                                 >
                                    Subtotal:
                                 </TableCell>
                                 <TableCell className='text-right font-medium'>
                                    {formatMonto(subtotal)}
                                 </TableCell>
                                 <TableCell />
                              </TableRow>
                              {/* Recargo (solo si aplica) */}
                              {recargo > 0 && (
                                 <TableRow>
                                    <TableCell
                                       colSpan={4}
                                       className='text-right text-amber-700 font-medium'
                                    >
                                       Recargo (+
                                       {formatPorcentaje(porcentajeMetodo)}%):
                                    </TableCell>
                                    <TableCell className='text-right text-amber-700 font-medium'>
                                       {formatMonto(recargo)}
                                    </TableCell>
                                    <TableCell />
                                 </TableRow>
                              )}
                              {/* Descuento (solo si aplica) */}
                              {descuentoCalculado > 0 && (
                                 <TableRow>
                                    <TableCell
                                       colSpan={4}
                                       className='text-right text-emerald-700 font-medium'
                                    >
                                       Descuento
                                       {descuentoTipo === "%"
                                          ? ` (-${descuentoValor}%)`
                                          : ""}
                                       :
                                    </TableCell>
                                    <TableCell className='text-right text-emerald-700 font-medium'>
                                       -{formatMonto(descuentoCalculado)}
                                    </TableCell>
                                    <TableCell />
                                 </TableRow>
                              )}

                              {/* Total Final */}
                              <TableRow className='bg-muted/50'>
                                 <TableCell
                                    colSpan={4}
                                    className='text-right font-bold text-lg'
                                 >
                                    TOTAL:
                                 </TableCell>
                                 <TableCell className='text-right font-bold text-lg'>
                                    {formatMonto(total)}
                                 </TableCell>
                                 <TableCell />
                              </TableRow>
                           </TableBody>
                        </Table>
                     </div>
                  )}
               </CardContent>
            </Card>

            <div className='flex justify-end items-center gap-4'>
               <div className='flex items-center space-x-2'>
                  <Checkbox
                     id='pagoCompleto'
                     checked={pagoCompleto}
                     onCheckedChange={(checked) =>
                        setValue("pagoCompleto", checked as boolean)
                     }
                  />
                  <Label htmlFor='pagoCompleto' className='cursor-pointer font-medium'>
                     El cliente pagó el total en este momento
                  </Label>
               </div>
               <div className='flex gap-4'>
                  {showCancelButton && (
                     <Button
                        type='button'
                        variant='outline'
                        onClick={onCancel || (() => window.history.back())}
                        disabled={isSubmitting}
                     >
                        Cancelar
                     </Button>
                  )}
                  <Button
                     type='submit'
                     disabled={isSubmitting || cart.length === 0 || !!errorDescuento}
                  >
                     {isSubmitting ? "Guardando..." : "Registrar Venta"}
                  </Button>
               </div>
            </div>

            <ClienteForm
               open={crearClienteOpen}
               onOpenChange={setCrearClienteOpen}
               onSubmit={handleCrearCliente}
               mode='create'
            />
         </form>

         {/* Dialog ítem personalizado */}
         <Dialog
            open={itemPersonalizadoOpen}
            onOpenChange={setItemPersonalizadoOpen}
         >
            <DialogContent className='sm:max-w-sm'>
               <DialogHeader>
                  <DialogTitle>Ítem personalizado</DialogTitle>
               </DialogHeader>
               <div className='space-y-4 py-2'>
                  <div className='space-y-2'>
                     <Label htmlFor='ip-nombre'>Nombre *</Label>
                     <Input
                        id='ip-nombre'
                        placeholder='Ej: Consulta, Servicio de baño...'
                        value={itemPersonalizado.nombre}
                        onChange={(e) =>
                           setItemPersonalizado((prev) => ({
                              ...prev,
                              nombre: e.target.value,
                           }))
                        }
                     />
                  </div>
                  <div className='grid grid-cols-2 gap-4'>
                     <div className='space-y-2'>
                        <Label htmlFor='ip-precio'>Precio *</Label>
                        <Input
                           id='ip-precio'
                           type='number'
                           min='0'
                           step='1'
                           placeholder='0'
                           value={itemPersonalizado.precio || ""}
                           onChange={(e) =>
                              setItemPersonalizado((prev) => ({
                                 ...prev,
                                 // Pesos enteros (venta_items.precio_unitario es INTEGER)
                                 precio: Math.round(parseFloat(e.target.value) || 0),
                              }))
                           }
                        />
                     </div>
                     <div className='space-y-2'>
                        <Label htmlFor='ip-cantidad'>Cantidad *</Label>
                        <Input
                           id='ip-cantidad'
                           type='number'
                           min='0.001'
                           step='any'
                           value={itemPersonalizado.cantidadStr}
                           onChange={(e) =>
                              setItemPersonalizado((prev) => ({
                                 ...prev,
                                 cantidadStr: e.target.value,
                              }))
                           }
                        />
                     </div>
                  </div>
               </div>
               <DialogFooter>
                  <Button
                     type='button'
                     variant='outline'
                     onClick={() => setItemPersonalizadoOpen(false)}
                  >
                     Cancelar
                  </Button>
                  <Button
                     type='button'
                     onClick={handleAddItemPersonalizado}
                     disabled={
                        !itemPersonalizado.nombre.trim() ||
                        itemPersonalizado.precio <= 0 ||
                        !(parseFloat(itemPersonalizado.cantidadStr) > 0)
                     }
                  >
                     <Plus className='mr-2 h-4 w-4' />
                     Agregar al carrito
                  </Button>
               </DialogFooter>
            </DialogContent>
         </Dialog>
      </>
   );
}
