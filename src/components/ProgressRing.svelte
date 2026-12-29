<script lang="ts">
  interface Props {
    fraction: number;
    size?: number;
  }

  let { fraction, size = 30 }: Props = $props();

  const clamped = $derived(Math.max(0, Math.min(1, fraction)));
  const percent = $derived(Math.round(clamped * 100));
  const stroke = 3;
  const radius = $derived((size - stroke * 2) / 2);
  const circumference = $derived(2 * Math.PI * radius);
  const dashoffset = $derived(circumference * (1 - clamped));
</script>

<span class="progress-ring" style:width="{size}px" style:height="{size}px" aria-hidden="true">
  <svg width={size} height={size} viewBox="0 0 {size} {size}" aria-hidden="true">
    <circle
      cx={size / 2}
      cy={size / 2}
      r={radius}
      fill="none"
      stroke="rgba(255,255,255,0.28)"
      stroke-width={stroke}
    />
    <circle
      cx={size / 2}
      cy={size / 2}
      r={radius}
      fill="none"
      stroke="#ffffff"
      stroke-width={stroke}
      stroke-linecap="round"
      stroke-dasharray={circumference}
      stroke-dashoffset={dashoffset}
      transform="rotate(-90 {size / 2} {size / 2})"
    />
  </svg>
  <span class="progress-ring-text">{percent}</span>
</span>

<style>
  .progress-ring {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: rgba(20, 16, 13, 0.76);
    backdrop-filter: blur(6px);
    border-radius: 50%;
    color: #fff;
  }

  .progress-ring-text {
    position: absolute;
    font-size: 0.58rem;
    font-weight: 700;
    line-height: 1;
  }
</style>
