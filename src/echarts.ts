import { BarChart, LineChart, TreemapChart } from "echarts/charts";
import { AriaComponent, GridComponent, MarkLineComponent, TooltipComponent } from "echarts/components";
import { init, use } from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";

// Só as peças que o site usa. Este arquivo só é baixado quando o primeiro gráfico aparece.
use([LineChart, BarChart, TreemapChart, GridComponent, TooltipComponent, MarkLineComponent, AriaComponent, CanvasRenderer]);
export { init };
