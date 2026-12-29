<template>
  <div class="print-layout">
    <!-- plain light page for printing / saving as PDF - no app bar, no dark theme -->
    <slot />
  </div>
</template>

<script>
export default {
  name: 'PrintLayout'
}
</script>

<style>
.print-layout {
  background: #fff;
  color: #212121;
  min-height: 100vh;
}
</style>
