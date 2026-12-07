# Ensayos de bombeo

Aplicación web libre para interpretar ensayos de bombeo en hidrología subterránea. Genera los ábacos a partir de las ecuaciones, ajusta las curvas de forma manual (arrastrando los datos sobre el ábaco, como la hoja transparente sobre la curva patrón) o automática (mínimos cuadrados), y entrega el resultado listo para el informe.

**Usar en línea: [javierggregorio.github.io/ensayos-de-bombeo](https://javierggregorio.github.io/ensayos-de-bombeo/)**

También funciona sin conexión: es un único archivo `index.html` que se abre en cualquier navegador, sin instalar nada. Está disponible en **español** (por defecto), **inglés** y **portugués**.

![Ensayos de bombeo: ábaco de Walton con los datos ajustados](docs/captura.png)

## Métodos

| Grupo | Método | Régimen | Datos |
|---|---|---|---|
| Acuífero confinado | Theis (ábaco W(u)) | transitorio | tiempo–descenso |
| | Cooper-Jacob | transitorio | tiempo–descenso |
| | Thiem | permanente | distancia–descenso |
| | Jacob distancia–descenso | transitorio | distancia–descenso a un tiempo dado |
| Acuífero semiconfinado | Walton (familia W(u, r/L)) | transitorio | tiempo–descenso |
| | Hantush-Jacob | permanente | distancia–descenso |
| | De Glee (K₀(r/L)) | permanente | distancia–descenso |
| Acuífero libre | Theis y Jacob con descensos corregidos s′ = s − s²/2D | transitorio | tiempo–descenso |
| | Boulton (curvas A y B, drenaje diferido) | transitorio | tiempo–descenso |
| | Thiem-Dupuit | permanente | distancia–descenso |
| Recuperación | Theis (recta s′ contra t/t′, forzada por (0, 0) o libre) | transitorio | tiempo desde la parada–descenso residual |
| | Curva de recuperación Theis/Hantush | transitorio | ídem, con distancia r |
| Ensayo escalonado | Hantush-Bierschenk y Rorabaugh, eficiencia del pozo | transitorio | tiempo–descenso en el pozo |
| Superposición y bordes | Simulador de superposición con pozos imagen (borde de recarga o barrera) | transitorio | pozos y puntos de control |
| | Distancia al pozo imagen desde un ensayo | transitorio | tiempo–descenso |

En los métodos de tiempo–descenso, salvo el escalonado, se grafica además la **derivada logarítmica** ds/d ln t (en gris; en Boulton, en la vista **Datos de campo**), útil para reconocer el flujo radial, el goteo, el drenaje diferido o el efecto de un borde.

![Theis en los ejes del ensayo, con la derivada logarítmica en gris](docs/theis-datos.png)

### Cómo se calculan las funciones de pozo

- **W(u)** de Theis: integral exponencial E₁(u), por serie para u < 1 y fracción continua para u ≥ 1.
- **W(u, r/L)** de Hantush, ∫ (1/y)·exp(−y − r²/4L²y) dy: para r/L ≤ 1, serie convergente en integrales exponenciales Eₙ(u), con la simetría W(u, β) = 2·K₀(β) − W(β²/4u, β) cuando u < β/2; para r/L > 1, cuadratura de Gauss-Legendre de 32 nodos. Error relativo menor que 10⁻¹³ para u ≤ 60 y r/L ≤ 20.
- **K₀**: desarrollos de Chebyshev de la biblioteca Cephes (Moshier, 1989), con error relativo del orden de 10⁻¹⁵.
- **Boulton**: para u < 3, inversión numérica de la transformada de Laplace por el método de Talbot de contorno fijo (Talbot, 1979; Abate y Valkó, 2004); para u ≥ 3, donde la inversión pierde precisión relativa, una integral real exacta con la función J de Goldstein (1953), por cuadratura de Gauss-Laguerre. Error relativo menor que 10⁻¹⁰ para r/B ≤ 3 y Sy/S ≤ 10⁴. Las curvas A coinciden con W(u, r/B) y las curvas B tienden a Theis con Sy.
- **Pozo imagen**: u′ se obtiene invirtiendo W(u′) en forma exacta (bisección en ln u), sin la aproximación logarítmica.

Los resultados se verificaron contra valores tabulados de las funciones, contra cálculos de alta precisión (mpmath) y contra los ejemplos incluidos (ver `test/`).

## Uso

1. Abrir `index.html` en el navegador.
2. Elegir el grupo (confinado, semiconfinado, libre, recuperación, escalonado, superposición y bordes) y el método.
3. Cargar el caudal, la distancia del piezómetro y los datos. Se pueden pegar dos columnas desde Excel o desde un archivo CSV, separadas por tabulación, punto y coma, coma o espacios, con coma o punto decimal, separador de miles cuando no es ambiguo (1.234,5 o 1,234.5) y potencias como 1,5·10⁻³. Las líneas de encabezado o de comentario (#) se ignoran; si una línea de datos no se puede leer, o si un separador se leyó como miles en unas líneas y como decimal en otras, un aviso indica la primera línea afectada.
4. Ajustar: arrastrar los datos sobre el ábaco o usar **Ajuste automático**. En Walton y Boulton, los deslizadores eligen la curva de la familia (r/L; r/B y Sy/S). Tocando un punto se lo excluye; las barras azules marcan el tramo usado. En el ábaco de Boulton los datos no se arrastran: la curva se mueve en la vista **Datos de campo** o con el ajuste automático.
5. Exportar: **Lámina PDF para informe** (en negro y grises, sin las barras de selección y con la recta de ajuste punteada; ábaco con el resultado, datos de campo, resultados, cálculo y tabla de datos), PNG o SVG del gráfico, o copiar los resultados.

Las rectas de ajuste (Cooper-Jacob, Thiem, Jacob distancia-descenso, Hantush-Jacob, Thiem-Dupuit, recuperación y pozo imagen) se escriben con logaritmo natural, T = Q/(4π·b); en **Opciones** se puede elegir el logaritmo decimal, T = 2,3026·Q/(4π·Δs). Los resultados son los mismos; cambian la pendiente que se muestra, las ecuaciones y las cuentas. El R² de cada recta aparece en el gráfico y en el informe. El botón **Modo oscuro** del encabezado cambia el tema de la página.

El **ajuste automático** (Levenberg-Marquardt; en las curvas tipo y en De Glee, con residuos en s o en log s según las opciones) avisa si un parámetro queda en el límite del ábaco o en su cota, o si no converge. Si cambia la selección (puntos excluidos, barras del tramo, espesor D u opciones), un ajuste automático se rehace solo; un ajuste manual se conserva. En Theis, Walton y Boulton da además el error estándar de T y S, que el resultado muestra con ±, y en Walton y Boulton un intervalo aproximado de L y c, o de Sy y B, salvo que sean muy inciertos. En Boulton, y en Walton cuando hace falta, prueba varios puntos de partida, porque el objetivo puede tener mínimos locales. Con series largas (registradores) las curvas tipo se ajustan a una submuestra de hasta 300 puntos repartidos en log t; el RMS y los puntos usados son los de toda la selección. En los métodos con descensos corregidos se avisa si el descenso máximo alcanza el espesor saturado inicial D, y en Thiem-Dupuit no se usan los puntos con s ≥ H₀. Los valores que no se pueden calcular o que los datos no determinan se muestran como «—».

En la recuperación de Theis, un selector junto al gráfico elige entre la recta forzada por (0, 0), que es la condición teórica cuando S′ = S (s′ = 0 para t/t′ = 1), y la recta libre, que además da la relación S′/S. El cálculo muestra la transmisividad con las dos variantes. El R² que se muestra es el centrado (1 − RSS/TSS), también con la recta por (0, 0).

Cada cálculo muestra primero la **aplicación a los datos** y debajo el bloque **Método y ecuaciones**, que explica el método, enumera sus hipótesis y muestra las ecuaciones que usa: la solución, la función de pozo, las aproximaciones y sus condiciones de validez, los despejes de los parámetros y, donde se grafica, la derivada. En los métodos que usan una recta (Cooper-Jacob, Thiem, Jacob distancia-descenso, Hantush-Jacob, Thiem-Dupuit, recuperación, Hantush-Bierschenk y pozo imagen) incluye el cambio de variable, la recta Y = a + b·X, lo que valen sus coeficientes y cómo se despejan los parámetros; en la aplicación a los datos aparece la recta ajustada con a, b y R². El bloque se puede plegar.

![Aplicación a los datos y método y ecuaciones de Cooper-Jacob](docs/ecuaciones.png)

En el ensayo escalonado (Hantush-Bierschenk) cada escalón se extrapola con la curva de superposición de Jacob de los incrementos de caudal hasta ese escalón, s = a + b·X con X = Σ (ΔQᵢ/Qₙ)·log(t − tᵢ) (Hantush, 1964), ajustada a sus lecturas desde el tiempo que se elige en **Extrapolar desde t del escalón**; en el primer escalón es una recta semilogarítmica. Los incrementos Δs se leen a un mismo Δt del inicio de cada escalón, y B, el descenso a Q de diseño y la eficiencia corresponden a t = Δt. Si el exponente P de Rorabaugh no queda determinado, se muestra «—».

El gráfico del escalonado se puede ampliar: arrastrando un rectángulo sobre la zona, con los botones **+** y **−** o con Ctrl + rueda. Ya ampliado, la **mano** desplaza el gráfico; el botón del rectángulo vuelve a ese modo para ampliar otra zona. Doble clic o **Ver todo** vuelve al gráfico completo.

![Ensayo escalonado ampliado, con la mano activa](docs/escalonado.png)

Los proyectos se guardan y se abren como archivos `.json`. Cada grupo trae ejemplos que se pueden reemplazar por datos propios (el del ensayo escalonado son los datos de Clark, 1977, tal como los presentan Kruseman y de Ridder, 1994); los datos de los ejemplos también están en `examples/` como CSV.

### Vista de ábaco

En Theis, Walton, Boulton y De Glee el resultado se muestra sobre el ábaco completo, con toda la familia de curvas rotulada y los datos superpuestos en la posición del ajuste. En Theis y Walton los ejes reales del ensayo (t y s) quedan arriba y a la derecha; en De Glee, r y s. El botón **Datos de campo** muestra la misma solución en los ejes del ensayo.

En el ábaco de Boulton los datos tempranos (●) van sobre las curvas A, con la escala 1/uA de arriba, y los tardíos (○) sobre las curvas B, con la escala 1/uB de abajo. Las curvas finas son las A y B clásicas, que suponen Sy ≫ S; la curva resaltada es la solución completa de Boulton con el r/B y el Sy/S del ajuste, partida en un tramo A y otro B como los datos. En este ábaco no se arrastran los datos ni se dibuja la derivada; para eso está la vista **Datos de campo**.

![Ábaco de Boulton](docs/abaco-boulton.png)

### Superposición y bordes

El simulador calcula en planta los descensos de varios pozos, con curvas de igual descenso, y representa un río o lago (borde de recarga) o una barrera impermeable con pozos imagen. También calcula el caudal necesario para lograr un descenso objetivo en los puntos de control.

![Simulador de superposición con pozos imagen](docs/superposicion.png)

### Planillas de campo

La tarjeta **Planilla de campo** descarga, para cada tipo de ensayo (bombeo a caudal constante, recuperación, escalonado y descensos estabilizados):

- una planilla **Excel (.xlsx)** con datos generales, coordenadas y sistema de referencia, datos del pozo y del equipo, nivel estático, puntos de observación, control de caudal y una hoja de lecturas por punto con el cronograma de tiempos ya cargado. Calcula el descenso, la hora programada de cada lectura y la distancia de cada piezómetro a partir de las coordenadas. Al terminar, las columnas de tiempo y descenso se copian y se pegan en la aplicación;
- la misma planilla en **PDF** para imprimir y llenar a mano.

![Planilla de lecturas](docs/planilla.png)

## Publicar en GitHub Pages

1. Subir el repositorio a GitHub.
2. En *Settings → Pages*, elegir *Deploy from a branch*, rama `main` y carpeta `/ (root)`.
3. La aplicación queda en `https://<usuario>.github.io/<repositorio>/`.

## Desarrollo

El código fuente está en `src/` y no usa dependencias externas. `index.html` se genera con:

```bash
node build.js
```

Pruebas (Node 18 o superior):

```bash
node --test
```

```
index.html        aplicación lista para usar (generada)
src/
  core.js         funciones de pozo, soluciones analíticas y ajustes
  app.js          interfaz, gráficos, exportación
  i18n.js         textos en español, inglés y portugués
  examples.js     ejemplos incluidos
  sheets.js       planillas de campo
  pdf.js          generador de PDF sin dependencias
  xlsx.js         generador de Excel sin dependencias
  index.html, style.css, svg.css
test/             pruebas automáticas
examples/         datos de los ejemplos en CSV
docs/             capturas
build.js          arma index.html
```

## Referencias de los métodos

- Theis, C. V. (1935). The relation between the lowering of the piezometric surface and the rate and duration of discharge of a well using ground-water storage. *Trans. Am. Geophys. Union* 16: 519–524.
- Cooper, H. H. y Jacob, C. E. (1946). A generalized graphical method for evaluating formation constants and summarizing well-field history. *Trans. Am. Geophys. Union* 27: 526–534.
- Thiem, G. (1906). *Hydrologische Methoden*. Leipzig.
- Dupuit, J. (1863). *Études théoriques et pratiques sur le mouvement des eaux*. París.
- De Glee, G. J. (1930). *Over grondwaterstromingen bij wateronttrekking door middel van putten*. Delft.
- Hantush, M. S. y Jacob, C. E. (1955). Non-steady radial flow in an infinite leaky aquifer. *Trans. Am. Geophys. Union* 36: 95–100.
- Walton, W. C. (1962). Selected analytical methods for well and aquifer evaluation. *Illinois State Water Survey Bulletin* 49.
- Boulton, N. S. (1963). Analysis of data from non-equilibrium pumping tests allowing for delayed yield from storage. *Proc. Inst. Civil Eng.* 26: 469–482.
- Prickett, T. A. (1965). Type-curve solution to aquifer tests under water-table conditions. *Ground Water* 3(3): 5–14.
- Jacob, C. E. (1944). Notes on determining permeability by pumping tests under water-table conditions. *U.S. Geological Survey*, informe mimeografiado.
- Jacob, C. E. (1947). Drawdown test to determine effective radius of artesian well. *Trans. Am. Soc. Civil Eng.* 112: 1047–1070.
- Rorabaugh, M. I. (1953). Graphical and theoretical analysis of step-drawdown test of artesian well. *Proc. Am. Soc. Civil Eng.* 79: 1–23.
- Hantush, M. S. (1964). Hydraulics of wells. En: Chow, V. T. (ed.), *Advances in Hydroscience* 1: 281–432.
- Bierschenk, W. H. (1963). Determining well efficiency by multiple step-drawdown tests. *IASH Publ.* 64: 493–507.
- Clark, L. (1977). The analysis and planning of step drawdown tests. *Q. J. Eng. Geol.* 10: 125–143.
- Bourdet, D., Ayoub, J. A. y Pirard, Y. M. (1989). Use of pressure derivative in well-test interpretation. *SPE Formation Evaluation* 4(2): 293–302.
- Kruseman, G. P. y de Ridder, N. A. (1994). *Analysis and evaluation of pumping test data*. 2.ª ed., ILRI Publ. 47. Wageningen.
- Talbot, A. (1979). The accurate numerical inversion of Laplace transforms. *J. Inst. Math. Appl.* 23: 97–120.
- Abate, J. y Valkó, P. P. (2004). Multi-precision Laplace transform inversion. *Int. J. Numer. Methods Eng.* 60: 979–993.
- Goldstein, S. (1953). On the mathematics of exchange processes in fixed columns. I. Mathematical solutions and asymptotic expansions. *Proc. R. Soc. Lond. A* 219: 151–171.
- Moshier, S. L. (1989). *Methods and programs for mathematical functions*. Ellis Horwood, Chichester.

## English

Free web app for pumping test analysis (Theis, Cooper-Jacob, Thiem, Walton, Hantush-Jacob, De Glee, Boulton, Thiem-Dupuit, recovery, step-drawdown and superposition with image wells). Type curves are generated from the equations and the result is shown over the full family of curves. Each method shows its explanation, assumptions and equations below the calculation, including the change of variable and line coefficients for the straight-line methods. It includes the log-derivative, a step-drawdown plot with zoom and pan, report sheets in PDF and field data sheets in Excel and PDF. Use it online at https://javierggregorio.github.io/ensayos-de-bombeo/ or open `index.html` in any browser; it works offline. Interface in Spanish, English and Portuguese.

## Português

Aplicativo web livre para interpretação de ensaios de bombeamento (Theis, Cooper-Jacob, Thiem, Walton, Hantush-Jacob, De Glee, Boulton, Thiem-Dupuit, recuperação, ensaio escalonado e superposição com poços imagem). As curvas-tipo são geradas a partir das equações e o resultado é mostrado sobre a família completa de curvas. Cada método mostra sua explicação, hipóteses e equações abaixo do cálculo, incluindo a mudança de variável e os coeficientes da reta nos métodos por reta. Inclui a derivada logarítmica, gráfico do ensaio escalonado com zoom e deslocamento, pranchas PDF para relatório e planilhas de campo em Excel e PDF. Use online em https://javierggregorio.github.io/ensayos-de-bombeo/ ou abra `index.html` em qualquer navegador; funciona offline. Interface em espanhol, inglês e português.

---

Desarrollado por **Ing. Javier Gregorio**.

Si el código te resulta útil, me gustaría saberlo. Las preguntas y los comentarios son bienvenidos en [javierggregorio@gmail.com](mailto:javierggregorio@gmail.com).

## Licencia

[MIT](LICENSE) © 2026 Javier Gregorio
