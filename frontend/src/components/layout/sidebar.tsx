'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import {
  Home,
  Map,
  Settings,
  Truck,
} from 'lucide-react';

const navigation = [
  {
    name: '数据统计',
    href: '/',
    icon: Home,
  },
  {
    name: '地图轨迹',
    href: '/map',
    icon: Map,
  },
  {
    name: '运费配置',
    href: '/freight',
    icon: Settings,
  },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <div className="flex h-full w-64 flex-col bg-background border-r">
      {/* Logo */}
      <div className="flex h-16 items-center px-6 border-b">
        <div className="flex items-center space-x-2">
          <Truck className="h-8 w-8 text-primary" />
          <div>
            <h1 className="text-xl font-bold">SmartPod</h1>
            <p className="text-xs text-muted-foreground">货运计费系统</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-4 py-6 space-y-2">
        {navigation.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                'flex items-center space-x-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                isActive
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground hover:bg-accent'
              )}
            >
              <item.icon className="h-5 w-5" />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="px-6 py-4 border-t">
        <p className="text-xs text-muted-foreground">
          版本 1.0.0
        </p>
      </div>
    </div>
  );
}