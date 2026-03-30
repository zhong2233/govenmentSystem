<template>
  <div class="tab-bar-layout">
    <TopBar />
    <main class="main-content">
      <div class="route-outlet">
        <router-view v-slot="{ Component }">
          <keep-alive>
            <component :is="Component" />
          </keep-alive>
        </router-view>
      </div>
    </main>
    <TabBar />
  </div>
</template>

<script setup lang="ts">
import TopBar from '../components/TopBar.vue'
import TabBar from '../components/TabBar.vue'
</script>

<style scoped>
.tab-bar-layout {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
}
.main-content {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  padding-bottom: env(safe-area-inset-bottom);
  display: flex;
  flex-direction: column;
}

.route-outlet {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow-y: auto;
  overflow-x: hidden;
  -webkit-overflow-scrolling: touch;
  scrollbar-gutter: stable;
}
</style>
